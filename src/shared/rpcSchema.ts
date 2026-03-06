import type { RPCSchema } from "electrobun/bun";

export type SinkInput = {
  index: number;
  name: string;
  mediaName: string | null;
  volume: number; // 0-100
};

export type AppRPCSchema = {
  bun: RPCSchema<{
    requests: {
      listSinkInputs: { params: undefined; response: SinkInput[] };
      setSinkInputVolume: {
        params: { index: number; volume: number };
        response: void;
      };
      quit: { params: undefined; response: void };
    };
  }>;
  webview: RPCSchema<{
    requests: Record<string, never>;
    messages: {
      sinkInputsChanged: void;
    };
  }>;
};
