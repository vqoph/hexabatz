package com.hexabatz.app.ui.editor

import androidx.compose.foundation.layout.Column
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.fillMaxWidth
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.rememberScrollState
import androidx.compose.foundation.text.BasicTextField
import androidx.compose.foundation.verticalScroll
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier.modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.SavedStateHandle
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.hexabatz.app.api.DocumentsApi
import com.hexabatz.app.api.PaginateDocumentRequest
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

data class EditorUiState(
    val title: String = "",
    val markdown: String = "",
    val revision: Int = 0,
    val pageCount: Int? = null,
    val error: String? = null,
)

/**
 * Editor shell: native long-text surface + **API-first** paginate/measure
 * (same online path as iOS). No Kotlin port of shared pagination/edit-window.
 * Wire UniFFI for edit-window after Phase 3 bindings are linked.
 */
@HiltViewModel
class DocumentEditorViewModel
    @Inject
    constructor(
        savedStateHandle: SavedStateHandle,
        private val documentsApi: DocumentsApi,
    ) : ViewModel() {
        private val documentId: String = checkNotNull(savedStateHandle["documentId"])
        private val _state = MutableStateFlow(EditorUiState())
        val state = _state.asStateFlow()

        fun load() {
            viewModelScope.launch {
                try {
                    val doc = documentsApi.get(documentId)
                    _state.value =
                        EditorUiState(
                            title = doc.title,
                            markdown = doc.markdown(),
                            revision = doc.revision,
                        )
                    paginateViaApi(doc.markdown())
                } catch (e: Exception) {
                    _state.value = _state.value.copy(error = e.message)
                }
            }
        }

        fun onMarkdownChange(value: String) {
            _state.value = _state.value.copy(markdown = value)
        }

        /** API-first destination paginate — never a local Kotlin algorithm. */
        fun paginateViaApi(content: String = _state.value.markdown) {
            viewModelScope.launch {
                try {
                    val result =
                        documentsApi.paginate(
                            PaginateDocumentRequest(content = content),
                        )
                    _state.value = _state.value.copy(pageCount = result.pageCount, error = null)
                } catch (e: Exception) {
                    _state.value = _state.value.copy(error = e.message)
                }
            }
        }
    }

@Composable
fun DocumentEditorScreen(viewModel: DocumentEditorViewModel) {
    val state by viewModel.state.collectAsState()
    LaunchedEffect(Unit) { viewModel.load() }

    Column(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        Text(state.title)
        state.pageCount?.let { Text("Pages (API): $it") }
        state.error?.let { Text(it) }
        BasicTextField(
            value = state.markdown,
            onValueChange = viewModel::onMarkdownChange,
            modifier =
                Modifier
                    .fillMaxWidth()
                    .weight(1f)
                    .verticalScroll(rememberScrollState())
                    .padding(top = 12.dp),
        )
    }
}
