import { BrowserView, BrowserWindow, Tray, Updater } from "electrobun/bun";
import type { AppRPCSchema, SinkInput } from "../shared/rpcSchema";

const DEV_SERVER_PORT = 5173;
const DEV_SERVER_URL = `http://localhost:${DEV_SERVER_PORT}`;

// Check if Vite dev server is running for HMR
async function getMainViewUrl(): Promise<string> {
  const channel = await Updater.localInfo.channel();
  if (channel === "dev") {
    try {
      await fetch(DEV_SERVER_URL, { method: "HEAD" });
      console.log(`HMR enabled: Using Vite dev server at ${DEV_SERVER_URL}`);
      return DEV_SERVER_URL;
    } catch {
      console.log(
        "Vite dev server not running. Run 'bun run dev:hmr' for HMR support.",
      );
    }
  }
  return "views://mainview/index.html";
}

async function runPactl(...args: string[]): Promise<string> {
  console.log("[pactl] running:", args.join(" "));
  const proc = Bun.spawn(["pactl", ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });
  const exitCode = await proc.exited;
  const output = await new Response(proc.stdout).text();
  console.log("[pactl] exit:", exitCode, "output length:", output.length);
  return output;
}

function parseSinkInputs(output: string): SinkInput[] {
  const inputs: SinkInput[] = [];
  const blocks = output.split(/^Sink Input #/m).slice(1);

  for (const block of blocks) {
    const indexMatch = block.match(/^(\d+)/);
    if (!indexMatch) continue;
    const index = parseInt(indexMatch[1]);

    const volumeMatch = block.match(/Volume:.*?(\d+)%/);
    const volume = volumeMatch ? parseInt(volumeMatch[1]) : 100;

    const nameMatch = block.match(/application\.name\s*=\s*"([^"]+)"/);
    const name = nameMatch ? nameMatch[1] : `Sink Input #${index}`;

    const mediaNameMatch = block.match(/media\.name\s*=\s*"([^"]+)"/);
    const mediaName = mediaNameMatch ? mediaNameMatch[1] : null;

    inputs.push({ index, name, mediaName, volume });
  }

  return inputs;
}

const rpc = BrowserView.defineRPC<AppRPCSchema>({
  handlers: {
    requests: {
      listSinkInputs: async () => {
        console.log("[rpc] listSinkInputs called");
        const output = await runPactl("list", "sink-inputs");
        const result = parseSinkInputs(output);
        console.log("[rpc] listSinkInputs returning", result.length, "inputs");
        return result;
      },
      setSinkInputVolume: async ({ index, volume }) => {
        console.log("[rpc] setSinkInputVolume called", { index, volume });
        await runPactl("set-sink-input-volume", String(index), `${volume}%`);
        console.log("[rpc] setSinkInputVolume done");
      },
      quit: () => process.exit(0),
    },
  },
});

async function watchSinkInputs() {
  const proc = Bun.spawn(["pactl", "subscribe"], { stdout: "pipe" });
  const reader = proc.stdout.getReader();
  const decoder = new TextDecoder();

  while (true) {
    const { done, value } = await reader.read();
    if (done) break;
    const line = decoder.decode(value);
    if (line.includes("sink-input") && (line.includes("'new'") || line.includes("'remove'"))) {
      rpc.send.sinkInputsChanged();
    }
  }
}

watchSinkInputs();

const url = await getMainViewUrl();

let activeWindow: BrowserWindow | null = null;

function openWindow() {
  if (activeWindow) {
    activeWindow.show();
    return;
  }
  activeWindow = new BrowserWindow({
    title: "Audio Mixer",
    url,
    frame: { width: 900, height: 700, x: 200, y: 200 },
    rpc,
  });
  activeWindow.on("close", () => {
    activeWindow = null;
  });
}

const tray = new Tray({ title: "Audio Mixer" });
tray.setMenu([
  { label: "Open Audio Mixer", action: "open" },
  { type: "separator" },
  { label: "Quit", action: "quit" },
]);

tray.on("tray-clicked", (event: any) => {
  const action = event?.data?.action;
  if (action === "quit") {
    process.exit(0);
  } else if (action === "open") {
    openWindow();
  }
});

openWindow();

console.log("Audio mixer app started!");
