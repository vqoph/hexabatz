package com.hexabatz.app.ui

import androidx.compose.material3.MaterialTheme
import androidx.compose.material3.lightColorScheme
import androidx.compose.runtime.Composable
import androidx.compose.ui.graphics.Color

private val Scheme =
    lightColorScheme(
        primary = Color(0xFF1B4332),
        secondary = Color(0xFF2D6A4F),
        background = Color(0xFFF8F6F1),
        surface = Color(0xFFF8F6F1),
        onPrimary = Color.White,
        onBackground = Color(0xFF1A1A1A),
        onSurface = Color(0xFF1A1A1A),
    )

@Composable
fun HexabatzTheme(content: @Composable () -> Unit) {
    MaterialTheme(colorScheme = Scheme, content = content)
}
