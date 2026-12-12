import { permanentRedirect } from "next/navigation";
import { siteRoutes } from "@/config/site";

// The large container is listed as a 20-yard dumpster now; keep old links working.
export default function TwentyTwoYardRedirect() {
  permanentRedirect(siteRoutes.dumpster20);
}
