import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // Permite abrir el modo desarrollo desde un celular en la misma red Wi-Fi.
  allowedDevOrigins: ["192.168.*.*", "10.*.*.*", "172.*.*.*"],
};

export default nextConfig;
