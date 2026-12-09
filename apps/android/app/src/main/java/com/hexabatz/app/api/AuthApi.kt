package com.hexabatz.app.api

import io.ktor.http.HttpMethod
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.serialization.Serializable

/** NestJS auth under `/api/auth`. Mirror of AuthAPI.swift. */
@Singleton
class AuthApi
    @Inject
    constructor(
        private val client: ApiClient,
        private val tokens: TokenStore,
    ) {
        suspend fun login(email: String, password: String): LoginResponse {
            val result =
                client.requestTyped<LoginResponse>(
                    method = HttpMethod.Post,
                    path = "auth/login",
                    body = LoginRequest(email, password),
                    authenticated = false,
                )
            tokens.accessToken = result.accessToken
            tokens.refreshToken = result.refreshToken
            return result
        }
    }
