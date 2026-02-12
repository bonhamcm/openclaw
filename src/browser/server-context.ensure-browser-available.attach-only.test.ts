import { describe, expect, it, vi } from "vitest";
import type { BrowserServerState } from "./server-context.js";

// Default mocks: HTTP reachable, WebSocket fails
vi.mock("./chrome.js", () => ({
  isChromeCdpReady: vi.fn(async () => false),
  isChromeReachable: vi.fn(async () => true),
  launchOpenClawChrome: vi.fn(async () => {
    throw new Error("unexpected launch");
  }),
  resolveOpenClawUserDataDir: vi.fn(() => "/tmp/openclaw"),
  stopOpenClawChrome: vi.fn(async () => {}),
}));

function makeAttachOnlyState(): BrowserServerState {
  return {
    server: null as never,
    port: 0,
    resolved: {
      enabled: true,
      evaluateEnabled: false,
      controlPort: 18791,
      cdpProtocol: "http" as const,
      cdpHost: "127.0.0.1",
      cdpIsLoopback: true,
      remoteCdpTimeoutMs: 1500,
      remoteCdpHandshakeTimeoutMs: 3000,
      color: "#FF4500",
      headless: true,
      noSandbox: false,
      attachOnly: true,
      defaultProfile: "openclaw",
      profiles: {
        openclaw: { cdpPort: 18800, color: "#FF4500" },
      },
    },
    profiles: new Map(),
  };
}

function makeRemoteCdpState(): BrowserServerState {
  return {
    server: null as never,
    port: 0,
    resolved: {
      enabled: true,
      evaluateEnabled: false,
      controlPort: 18791,
      cdpProtocol: "https" as const,
      cdpHost: "browserless.example",
      cdpIsLoopback: false,
      remoteCdpTimeoutMs: 1500,
      remoteCdpHandshakeTimeoutMs: 3000,
      color: "#FF4500",
      headless: true,
      noSandbox: false,
      attachOnly: false,
      defaultProfile: "remote",
      profiles: {
        remote: {
          cdpUrl: "https://browserless.example/chrome?token=abc",
          cdpPort: 443,
          color: "#00AA00",
        },
      },
    },
    profiles: new Map(),
  };
}

function makeLocalState(): BrowserServerState {
  return {
    server: null as never,
    port: 0,
    resolved: {
      enabled: true,
      evaluateEnabled: false,
      controlPort: 18791,
      cdpProtocol: "http" as const,
      cdpHost: "127.0.0.1",
      cdpIsLoopback: true,
      remoteCdpTimeoutMs: 1500,
      remoteCdpHandshakeTimeoutMs: 3000,
      color: "#FF4500",
      headless: true,
      noSandbox: false,
      attachOnly: false,
      defaultProfile: "openclaw",
      profiles: {
        openclaw: { cdpPort: 18800, color: "#FF4500" },
      },
    },
    profiles: new Map(),
  };
}

describe("ensureBrowserAvailable attachOnly / remote CDP ownership check (#5690)", () => {
  it("calls onEnsureAttachTarget and recovers for attachOnly profile when WS fails", async () => {
    vi.resetModules();

    let wsReady = false;
    vi.doMock("./chrome.js", () => ({
      isChromeCdpReady: vi.fn(async () => wsReady),
      isChromeReachable: vi.fn(async () => true),
      launchOpenClawChrome: vi.fn(async () => {
        throw new Error("unexpected launch");
      }),
      resolveOpenClawUserDataDir: vi.fn(() => "/tmp/openclaw"),
      stopOpenClawChrome: vi.fn(async () => {}),
    }));

    const { createBrowserRouteContext } = await import("./server-context.js");

    const onEnsureAttachTarget = vi.fn(async () => {
      wsReady = true;
    });

    const state = makeAttachOnlyState();
    const ctx = createBrowserRouteContext({
      getState: () => state,
      onEnsureAttachTarget,
    });
    const profileCtx = ctx.forProfile("openclaw");

    await profileCtx.ensureBrowserAvailable();
    expect(onEnsureAttachTarget).toHaveBeenCalledTimes(1);
  });

  it("throws descriptive error for attachOnly profile when WS fails and no recovery callback", async () => {
    vi.resetModules();

    vi.doMock("./chrome.js", () => ({
      isChromeCdpReady: vi.fn(async () => false),
      isChromeReachable: vi.fn(async () => true),
      launchOpenClawChrome: vi.fn(async () => {
        throw new Error("unexpected launch");
      }),
      resolveOpenClawUserDataDir: vi.fn(() => "/tmp/openclaw"),
      stopOpenClawChrome: vi.fn(async () => {}),
    }));

    const { createBrowserRouteContext } = await import("./server-context.js");
    const state = makeAttachOnlyState();
    const ctx = createBrowserRouteContext({ getState: () => state });
    const profileCtx = ctx.forProfile("openclaw");

    await expect(profileCtx.ensureBrowserAvailable()).rejects.toThrow(
      /attachOnly.*CDP websocket.*not reachable/,
    );
  });

  it("calls onEnsureAttachTarget and recovers for remote CDP profile when WS fails", async () => {
    vi.resetModules();

    let wsReady = false;
    vi.doMock("./chrome.js", () => ({
      isChromeCdpReady: vi.fn(async () => wsReady),
      isChromeReachable: vi.fn(async () => true),
      launchOpenClawChrome: vi.fn(async () => {
        throw new Error("unexpected launch");
      }),
      resolveOpenClawUserDataDir: vi.fn(() => "/tmp/openclaw"),
      stopOpenClawChrome: vi.fn(async () => {}),
    }));

    const { createBrowserRouteContext } = await import("./server-context.js");

    const onEnsureAttachTarget = vi.fn(async () => {
      wsReady = true;
    });

    const state = makeRemoteCdpState();
    const ctx = createBrowserRouteContext({
      getState: () => state,
      onEnsureAttachTarget,
    });
    const profileCtx = ctx.forProfile("remote");

    await profileCtx.ensureBrowserAvailable();
    expect(onEnsureAttachTarget).toHaveBeenCalledTimes(1);
  });

  it("throws descriptive error for remote CDP profile when WS fails and no recovery callback", async () => {
    vi.resetModules();

    vi.doMock("./chrome.js", () => ({
      isChromeCdpReady: vi.fn(async () => false),
      isChromeReachable: vi.fn(async () => true),
      launchOpenClawChrome: vi.fn(async () => {
        throw new Error("unexpected launch");
      }),
      resolveOpenClawUserDataDir: vi.fn(() => "/tmp/openclaw"),
      stopOpenClawChrome: vi.fn(async () => {}),
    }));

    const { createBrowserRouteContext } = await import("./server-context.js");
    const state = makeRemoteCdpState();
    const ctx = createBrowserRouteContext({ getState: () => state });
    const profileCtx = ctx.forProfile("remote");

    await expect(profileCtx.ensureBrowserAvailable()).rejects.toThrow(
      /Remote CDP websocket.*not reachable/,
    );
  });

  it("still throws ownership error for local profile when WS fails and no running process", async () => {
    vi.resetModules();

    vi.doMock("./chrome.js", () => ({
      isChromeCdpReady: vi.fn(async () => false),
      isChromeReachable: vi.fn(async () => true),
      launchOpenClawChrome: vi.fn(async () => {
        throw new Error("unexpected launch");
      }),
      resolveOpenClawUserDataDir: vi.fn(() => "/tmp/openclaw"),
      stopOpenClawChrome: vi.fn(async () => {}),
    }));

    const { createBrowserRouteContext } = await import("./server-context.js");
    const state = makeLocalState();
    const ctx = createBrowserRouteContext({ getState: () => state });
    const profileCtx = ctx.forProfile("openclaw");

    await expect(profileCtx.ensureBrowserAvailable()).rejects.toThrow(
      /Port.*in use.*but not by openclaw/,
    );
  });
});
