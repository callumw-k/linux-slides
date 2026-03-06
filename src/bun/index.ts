import { BrowserView, BrowserWindow, Updater } from "electrobun/bun";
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
  const proc = Bun.spawn(["pactl", ...args], {
    stdout: "pipe",
    stderr: "pipe",
  });
  await proc.exited;
  return new Response(proc.stdout).text();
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

    inputs.push({ index, name, volume });
  }

  return inputs;
}

const rpc = BrowserView.defineRPC<AppRPCSchema>({
  handlers: {
    requests: {
      listSinkInputs: async () => {
        const output = await runPactl("list", "sink-inputs");
        return parseSinkInputs(output);
      },
      setSinkInputVolume: async ({ index, volume }) => {
        await runPactl("set-sink-input-volume", String(index), `${volume}%`);
      },
    },
  },
});

const url = await getMainViewUrl();

const mainWindow = new BrowserWindow({
  title: "Audio Mixer",
  url,
  renderer: "cef",
  frame: {
    width: 900,
    height: 700,
    x: 200,
    y: 200,
  },
  rpc,
});

console.log("Audio mixer app started!");
