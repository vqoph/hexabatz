package com.hexabatz.core

/**
 * Placeholder until `scripts/generate-uniffi-kotlin.sh` produces real bindings
 * and the native `.so` is packaged.
 *
 * Hard rule: do not reimplement packages/shared algorithms here.
 */
object HexabatzCoreBridge {
    const val IS_LINKED: Boolean = false

    fun shouldUseEditWindow(contentUtf16Count: Int): Boolean {
        // Linked path: return Ffi.ffiShouldUseEditWindow(contentUtf16Count.toUInt())
        return contentUtf16Count > 80_000
    }
}
