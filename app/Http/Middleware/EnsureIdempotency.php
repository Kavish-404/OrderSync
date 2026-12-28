<?php

namespace App\Http\Middleware;

use App\Models\IdempotencyKey;
use Closure;
use Illuminate\Database\UniqueConstraintViolationException;
use Illuminate\Http\JsonResponse;
use Illuminate\Http\Request;
use Symfony\Component\HttpFoundation\Response;
use Throwable;

class EnsureIdempotency
{
    private const TTL_HOURS = 24;

    public function handle(Request $request, Closure $next): Response
    {
        if (! $request->headers->has('Idempotency-Key')) {
            return $next($request);
        }

        $key = trim((string) $request->header('Idempotency-Key'));

        if ($key === '' || strlen($key) > 255) {
            return response()->json([
                'message' => 'The Idempotency-Key header must be between 1 and 255 characters.',
                'errors' => [
                    'Idempotency-Key' => ['The Idempotency-Key header must be between 1 and 255 characters.'],
                ],
            ], 422);
        }

        $user = $request->user();

        if (! $user) {
            return response()->json([
                'message' => 'Unauthenticated.',
            ], 401);
        }

        $endpoint = $request->method().' /'.ltrim($request->path(), '/');
        $requestHash = hash(
            'sha256',
            (string) json_encode($this->normalizePayload($request->all()), JSON_UNESCAPED_UNICODE | JSON_UNESCAPED_SLASHES)
        );

        $existingResponse = $this->findExistingResponse($user->id, $key, $endpoint, $requestHash);

        if ($existingResponse !== null) {
            return $existingResponse;
        }

        try {
            $record = IdempotencyKey::query()->create([
                'user_id' => $user->id,
                'key' => $key,
                'endpoint' => $endpoint,
                'request_hash' => $requestHash,
                'status' => 'processing',
                'expires_at' => now()->addHours(self::TTL_HOURS),
            ]);
        } catch (UniqueConstraintViolationException) {
            return $this->findExistingResponse($user->id, $key, $endpoint, $requestHash)
                ?? response()->json([
                    'message' => 'A request with this idempotency key is currently being processed.',
                ], 409);
        }

        try {
            $response = $next($request);
        } catch (Throwable $e) {
            $record->delete();
            throw $e;
        }

        $statusCode = $response->getStatusCode();

        if ($statusCode >= 200 && $statusCode < 300) {
            $decodedBody = json_decode((string) $response->getContent(), true);

            $record->update([
                'status' => 'completed',
                'response_status' => $statusCode,
                'response_body' => is_array($decodedBody) ? $decodedBody : null,
                'expires_at' => now()->addHours(self::TTL_HOURS),
            ]);
        } else {
            $record->delete();
        }

        return $response;
    }

    private function findExistingResponse(
        int $userId,
        string $key,
        string $endpoint,
        string $requestHash
    ): ?JsonResponse {
        $existing = IdempotencyKey::query()
            ->where('user_id', $userId)
            ->where('key', $key)
            ->where('endpoint', $endpoint)
            ->first();

        if (! $existing) {
            return null;
        }

        if ($existing->expires_at->isPast()) {
            $existing->delete();

            return null;
        }

        if (! hash_equals($existing->request_hash, $requestHash)) {
            return response()->json([
                'message' => 'Idempotency key already used with a different request payload.',
            ], 409);
        }

        if ($existing->status === 'processing') {
            return response()->json([
                'message' => 'A request with this idempotency key is currently being processed.',
            ], 409);
        }

        return response()
            ->json($existing->response_body, $existing->response_status ?? 200)
            ->header('Idempotency-Replayed', 'true');
    }

    private function normalizePayload(mixed $data): mixed
    {
        if (! is_array($data)) {
            return $data;
        }

        $normalized = array_map(fn ($value) => $this->normalizePayload($value), $data);

        if (! array_is_list($normalized)) {
            ksort($normalized);
        }

        return $normalized;
    }
}
