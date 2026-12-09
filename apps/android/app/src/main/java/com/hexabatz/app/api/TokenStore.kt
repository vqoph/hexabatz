package com.hexabatz.app.api

import javax.inject.Inject
import javax.inject.Singleton

/**
 * In-memory token holder (mirrors iOS Keychain-backed store at a smaller scale).
 * Persist later; enough for the Compose shell.
 */
@Singleton
class TokenStore
    @Inject
    constructor() {
        @Volatile var accessToken: String? = null

        @Volatile var refreshToken: String? = null

        fun clear() {
            accessToken = null
            refreshToken = null
        }
    }
