<!DOCTYPE html>
<html lang="en">
<head>
    <meta charset="UTF-8">
    <meta name="viewport" content="width=device-width, initial-scale=1.0">
    <title>OrderSync — Multi-Vendor Order Platform</title>
    @viteReactRefresh
    @vite(['resources/css/app.css', 'resources/js/main.jsx'])
</head>
<body class="bg-slate-50 text-slate-900 min-h-screen antialiased">
    <div id="root" data-demo="{{ app()->environment('local') ? '1' : '0' }}"></div>
</body>
</html>
