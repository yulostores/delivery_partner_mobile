import { Image } from "react-native";

import logoMark from "../../../assets/logo-mark.png";

// The Yulo Stores logo without its words (client's logo, 2026-12-20). Decorative: the name is
// always next to it. Made for a white background.
export default function LogoMark({ width }) {
  return <Image source={logoMark} style={{ width, height: (width * 278) / 384 }} resizeMode="contain" accessible={false} />;
}
