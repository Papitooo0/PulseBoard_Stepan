import { useEffect, useState } from "react";

// Official Stepan logo: public/logo-stepan.png (white on transparent,
// 5292x1200, from stepan.com). It is used as a CSS mask, so the original
// shape is kept and the colour fits the background: white on the navy header
// of the office view, the theme colour in TV mode.
const LOGO_SRC = "/logo-stepan.png";
const ASPECT = 5292 / 1200;

export function Logo({ tv = false }) {
  const [status, setStatus] = useState("loading");

  useEffect(() => {
    const image = new Image();
    image.onload = () => setStatus("ok");
    image.onerror = () => setStatus("missing");
    image.src = LOGO_SRC;
  }, []);

  if (status === "missing") {
    return (
      <span className={tv ? "text-[2.6vh] font-black leading-none text-tv-logo" : "text-xl font-semibold leading-none text-white"}>
        STEPAN
      </span>
    );
  }

  const mask = {
    WebkitMaskImage: `url(${LOGO_SRC})`,
    maskImage: `url(${LOGO_SRC})`,
    WebkitMaskSize: "contain",
    maskSize: "contain",
    WebkitMaskRepeat: "no-repeat",
    maskRepeat: "no-repeat",
    WebkitMaskPosition: "left center",
    maskPosition: "left center",
    aspectRatio: String(ASPECT)
  };

  return (
    <span
      role="img"
      aria-label="Stepan"
      style={mask}
      className={tv ? "block h-[2.8vh] bg-tv-logo" : "block h-[25px] bg-white"}
    />
  );
}
