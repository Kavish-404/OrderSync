<?php

use Illuminate\Support\Facades\Route;

Route::view('/', 'app')->name('home');
Route::view('/login', 'app');
Route::view('/dashboard/{any?}', 'app')->where('any', '.*');
