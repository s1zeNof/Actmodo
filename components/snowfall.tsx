"use client";
import type { CSSProperties } from "react";
import { Snowflake } from "lucide-react";
import { usePathname } from "next/navigation";
import styles from "./snowfall.module.css";

const flakes = Array.from({ length: 54 }, (_, index) => ({
  left: ((index * 73 + 19) % 100) + "%",
  delay: -((index * 47) % 170) / 10 + "s",
  duration: 13 + (index % 7) * 2 + "s",
  size: 7 + ((index * 7) % 9) + "px",
}));

export default function Snowfall() {
  const path = usePathname();
  if (path.startsWith("/app") || path.startsWith("/auth")) return null;
  return (
    <div className={styles.snow} aria-hidden="true">
      {flakes.map((flake, index) => (
        <i
          key={index}
          style={
            {
              left: flake.left,
              animationDelay: flake.delay,
              animationDuration: flake.duration,
              "--flake-size": flake.size,
            } as CSSProperties
          }
        >
          <Snowflake strokeWidth={1.7} />
        </i>
      ))}
    </div>
  );
}
