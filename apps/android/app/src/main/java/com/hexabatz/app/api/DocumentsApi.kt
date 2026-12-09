package com.hexabatz.app.api

import io.ktor.http.HttpMethod
import javax.inject.Inject
import javax.inject.Singleton
import kotlinx.serialization.Serializable

/**
 * NestJS document CRUD under `/api/documents`.
 * Mirror of DocumentsAPI.swift — including API-first paginate/measure.
 *
 * Hard rule: do not port paginateDocument / edit-window algorithms to Kotlin.
 */
@Singleton
class DocumentsApi
    @Inject
    constructor(
        private val client: ApiClient,
    ) {
        suspend fun list(): List<DocumentSummary> =
            client.requestTyped(HttpMethod.Get, "documents")

        suspend fun get(id: String): DocumentDetail =
            client.requestTyped(HttpMethod.Get, "documents/$id")

        suspend fun put(
            id: String,
            revision: Int,
            body: UpdateDocumentBody,
        ): DocumentDetail =
            client.requestTyped(
                method = HttpMethod.Put,
                path = "documents/$id",
                body = body,
                headers = mapOf("If-Match" to revision.toString()),
            )

        /** `POST /api/documents/paginate` — destination pageCount + breaks (no persist). */
        suspend fun paginate(body: PaginateDocumentRequest): PaginateDocumentResponse =
            client.requestTyped(HttpMethod.Post, "documents/paginate", body = body)
    }

@Serializable
data class DocumentSummary(
    val id: String,
    val title: String,
    val revision: Int? = null,
)

@Serializable
data class DocumentDetail(
    val id: String,
    val title: String,
    val body: String? = null,
    val content: String? = null,
    val revision: Int = 0,
) {
    fun markdown(): String = body ?: content.orEmpty()
}

@Serializable
data class UpdateDocumentBody(
    val title: String? = null,
    val content: String? = null,
)

@Serializable
data class PaginateDocumentRequest(
    val content: String,
    val pageLayout: Map<String, String>? = null,
    val typographyId: String? = null,
)

@Serializable
data class PaginateDocumentResponse(
    val pageCount: Int,
    val breaks: List<PaginateBreak> = emptyList(),
)

@Serializable
data class PaginateBreak(
    val pos: Int,
    val trailingSpacePx: Double? = null,
)
