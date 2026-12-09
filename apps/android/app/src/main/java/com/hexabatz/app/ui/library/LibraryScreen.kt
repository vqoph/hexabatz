package com.hexabatz.app.ui.library

import androidx.compose.foundation.clickable
import androidx.compose.foundation.layout.fillMaxSize
import androidx.compose.foundation.layout.padding
import androidx.compose.foundation.lazy.LazyColumn
import androidx.compose.foundation.lazy.items
import androidx.compose.material3.ListItem
import androidx.compose.material3.Text
import androidx.compose.runtime.Composable
import androidx.compose.runtime.LaunchedEffect
import androidx.compose.runtime.collectAsState
import androidx.compose.runtime.getValue
import androidx.compose.ui.Modifier.modifier
import androidx.compose.ui.unit.dp
import androidx.lifecycle.ViewModel
import androidx.lifecycle.viewModelScope
import com.hexabatz.app.api.DocumentSummary
import com.hexabatz.app.api.DocumentsApi
import dagger.hilt.android.lifecycle.HiltViewModel
import javax.inject.Inject
import kotlinx.coroutines.flow.MutableStateFlow
import kotlinx.coroutines.flow.asStateFlow
import kotlinx.coroutines.launch

@HiltViewModel
class LibraryViewModel
    @Inject
    constructor(
        private val documentsApi: DocumentsApi,
    ) : ViewModel() {
        private val _docs = MutableStateFlow<List<DocumentSummary>>(emptyList())
        val docs = _docs.asStateFlow()
        private val _error = MutableStateFlow<String?>(null)
        val error = _error.asStateFlow()

        fun load() {
            viewModelScope.launch {
                try {
                    _docs.value = documentsApi.list()
                } catch (e: Exception) {
                    _error.value = e.message
                }
            }
        }
    }

@Composable
fun LibraryScreen(
    viewModel: LibraryViewModel,
    onOpenDocument: (String) -> Unit,
) {
    val docs by viewModel.docs.collectAsState()
    val error by viewModel.error.collectAsState()
    LaunchedEffect(Unit) { viewModel.load() }

    LazyColumn(modifier = Modifier.fillMaxSize().padding(16.dp)) {
        error?.let { item { Text(it) } }
        items(docs, key = { it.id }) { doc ->
            ListItem(
                headlineContent = { Text(doc.title) },
                supportingContent = { Text(doc.id) },
                modifier = Modifier.clickable { onOpenDocument(doc.id) },
            )
        }
    }
}
