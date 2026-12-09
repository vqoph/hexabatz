package com.hexabatz.app.ui

import androidx.compose.runtime.Composable
import androidx.hilt.navigation.compose.hiltViewModel
import androidx.navigation.NavType
import androidx.navigation.compose.NavHost
import androidx.navigation.compose.composable
import androidx.navigation.compose.rememberNavController
import androidx.navigation.navArgument
import com.hexabatz.app.ui.auth.LoginScreen
import com.hexabatz.app.ui.editor.DocumentEditorScreen
import com.hexabatz.app.ui.library.LibraryScreen

object Routes {
    const val Login = "login"
    const val Library = "library"
    const val Editor = "editor/{documentId}"

    fun editor(documentId: String) = "editor/$documentId"
}

@Composable
fun HexabatzNavHost() {
    val nav = rememberNavController()
    NavHost(navController = nav, startDestination = Routes.Login) {
        composable(Routes.Login) {
            LoginScreen(
                viewModel = hiltViewModel(),
                onLoggedIn = {
                    nav.navigate(Routes.Library) {
                        popUpTo(Routes.Login) { inclusive = true }
                    }
                },
            )
        }
        composable(Routes.Library) {
            LibraryScreen(
                viewModel = hiltViewModel(),
                onOpenDocument = { id -> nav.navigate(Routes.editor(id)) },
            )
        }
        composable(
            Routes.Editor,
            arguments = listOf(navArgument("documentId") { type = NavType.StringType }),
        ) {
            DocumentEditorScreen(viewModel = hiltViewModel())
        }
    }
}
