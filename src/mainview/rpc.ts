import { Electroview } from "electrobun/view";
import type { AppRPCSchema } from "../shared/rpcSchema";

const rpc = Electroview.defineRPC<AppRPCSchema>({
  handlers: {
    messages: {
      sinkInputsChanged: () => {
        window.dispatchEvent(new CustomEvent("sinkInputsChanged"));
      },
    },
  },
});

let _electroview: Electroview<typeof rpc> | null = null;

export function getElectroview() {
  if (!_electroview) {
    _electroview = new Electroview({ rpc });
  }
  return _electroview;
}
