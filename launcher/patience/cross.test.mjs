// The cross of an old game's window keeps its world and is no fall: node --test launcher/patience/cross.test.mjs
// Needs a JDK in JAVA_HOME and a screen: the window is a real one.
import assert from "node:assert/strict";
import { execFileSync, spawnSync } from "node:child_process";
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from "node:fs";
import { tmpdir } from "node:os";
import { join } from "node:path";
import { fileURLToPath } from "node:url";
import test from "node:test";

const jdk = process.env.JAVA_HOME;
const helper = fileURLToPath(new URL("../src-tauri/resources/mcdev-patience.jar", import.meta.url));

// Shaped as the program that shows Classic and Infdev, and as their applet: written here, not taken from them.
const WINDOW = `package net.minecraft.launchwrapper.injector;
import java.awt.Frame;
import java.awt.event.*;
public class AlphaVanillaTweakInjector {
  public static void main(String[] said) throws Exception {
    Frame frame = new Frame();
    frame.add(new net.minecraft.client.MinecraftApplet(said[1]));
    frame.setBounds(-4000, 0, 200, 200);
    frame.setVisible(true);
    frame.addWindowListener(new WindowAdapter() { @Override public void windowClosing(WindowEvent e) { System.exit(1); } });
    Thread.sleep(500);
    frame.dispatchEvent(new WindowEvent(frame, WindowEvent.WINDOW_CLOSING));
    Thread.sleep(60000);
  }
}`;
const APPLET = `package net.minecraft.client;
public class MinecraftApplet extends java.awt.Panel {
  private final Thread game;
  public MinecraftApplet(String how) {
    game = new Thread(() -> { try { Thread.sleep(how.equals("fallen") ? 0 : 60000); } catch (InterruptedException e) { } });
    game.setDaemon(true);
    game.start();
  }
  public void destroy() { System.out.println("world kept"); }
}`;

test("the cross of an old game", { skip: !jdk && "no JAVA_HOME" }, async (t) => {
  const work = mkdtempSync(join(tmpdir(), "forum-cross-"));
  t.after(() => rmSync(work, { recursive: true, force: true }));
  const put = (path, text) => (mkdirSync(join(work, path, ".."), { recursive: true }), writeFileSync(join(work, path), text), join(work, path));
  execFileSync(join(jdk, "bin", "javac"), ["-d", join(work, "out"), put("w/AlphaVanillaTweakInjector.java", WINDOW), put("a/MinecraftApplet.java", APPLET)]);
  const run = (how, ...options) => {
    const over = spawnSync(join(jdk, "bin", "java"), [...options, "-cp", join(work, "out"), "net.minecraft.launchwrapper.injector.AlphaVanillaTweakInjector", "net.minecraft.launchwrapper.AlphaVanillaTweaker", how], { encoding: "utf8", timeout: 40000 });
    return { code: over.status, kept: over.stdout.includes("world kept"), said: over.stderr };
  };
  if (run("plays", "-Djava.awt.headless=false").said.includes("HeadlessException")) return t.skip("no screen");
  const agent = `-javaagent:${helper}`;
  assert.deepEqual(run("plays"), { code: 1, kept: false, said: "" }, "the window as it is without the launcher");
  assert.deepEqual(run("plays", agent), { code: 0, kept: true, said: "" });
  assert.deepEqual(run("fallen", agent), { code: 1, kept: false, said: "" }, "a game that had fallen stays a fall");
});
