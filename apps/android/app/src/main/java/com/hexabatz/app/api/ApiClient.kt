package com.hexabatz.app.api

import io.ktor.client.HttpClient
import io.ktor.client.call.body
import io.ktor.client.request.header
import io.ktor.client.request.request
import io.ktor.client.request.setBody
import io.ktor.client.statement.bodyAsText
import io.ktor.http.HttpMethod
import io.ktor.http.HttpStatusCode
import io.ktor.http.isSuccess
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.serialization.Serializable

/**
 * Shared HTTP client for NestJS `/api` routes.
 * Mirror of `apps/ios/.../APIClient.swift`: Bearer access token, refresh once on 401,
 * then retry; otherwise signal logout. Supports `If-Match` for document PUTs.
 */
@Singleton
class ApiClient
    @Inject
    constructor(
        private val client: HttpClient,
        private val tokens: TokenStore,
    ) {
        var onUnauthorized: (() -> Unit)? = null

        suspend inline fun <reified T> requestTyped(
            method: HttpMethod,
            path: String,
            body: Any? = null,
            headers: Map<String, String> = emptyMap(),
            authenticated: Boolean = true,
            allowRetry: Boolean = true,
        ): T {
            val response =
                client.request(path.trimStart('/')) {
                    this.method = method
                    headers.forEach { (k, v) -> header(k, v) }
                    if (authenticated) {
                        tokens.accessToken?.let { header("Authorization", "Bearer $it") }
                    }
                    if (body != null) setBody(body)
                }
            if (response.status == HttpStatusCode.Unauthorized && authenticated && allowRetry) {
                refreshTokens()
                return requestTyped(method, path, body, headers, authenticated, allowRetry = false)
            }
            if (response.status == HttpStatusCode.Unauthorized) {
                tokens.clear()
                onUnauthorized?.invoke()
                throw ApiException.Unauthorized
            }
            if (!response.status.isSuccess()) {
                throw ApiException.Http(response.status.value, response.bodyAsText())
            }
            if (response.status == HttpStatusCode.NoContent) {
                @Suppress("UNCHECKED_CAST")
                return Unit as T
            }
            return response.body()
        }

        suspend fun refreshTokens() {
            val refresh = tokens.refreshToken ?: throw ApiException.Unauthorized
            val result =
                client.request("auth/refresh") {
                    method = HttpMethod.Post
                    setBody(RefreshRequest(refresh))
                }
            if (!result.status.isSuccess()) {
                tokens.clear()
                onUnauthorized?.invoke()
                throw ApiException.Unauthorized
            }
            val tokensBody: AuthTokens = result.body()
            tokens.accessToken = tokensBody.accessToken
            tokens.refreshToken = tokensBody.refreshToken
        }
    }

sealed class ApiException : Exception() {
    data object Unauthorized : ApiException()

    data class Http(val code: Int, val body: String) : ApiException()
}

@Serializable
data class AuthTokens(
    val accessToken: String,
    val refreshToken: String,
)

@Serializable
data class RefreshRequest(val refreshToken: String)

@Serializable
data class LoginRequest(
    val email: String,
    val password: String,
)

@Serializable
data class LoginResponse(
    val accessToken: String,
    val refreshToken: String,
)
