package ru.forumminecraft.launcher

import android.app.Service
import android.content.Intent
import android.os.Binder

/**
 * The game's hold on the launcher behind it. Android freezes a process about a minute after its
 * activity is covered, and the launcher's holds the line to friends and carries their worlds.
 * Bound to the game's process, it counts as a part of what is on the screen for as long as the
 * game does. Unlike a foreground service this needs no notification and knows no time limit.
 */
class LauncherLink : Service() {
    override fun onBind(intent: Intent?) = Binder()
}
