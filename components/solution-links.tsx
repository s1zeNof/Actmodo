"use client";
import Link from "next/link";
import Image from "next/image";
import { useEffect, useRef, useState, useId } from "react";
import {
  Megaphone,
  FlaskConical,
  Users,
  ChartNoAxesCombined,
  Layers3,
  Globe,
  ArrowRight,
  ChevronDown,
  ChevronLeft,
  ChevronRight,
} from "lucide-react";
import s from "./solutions.module.css";

const guides = [
  {
    slug: "web3-campaign-management",
    name: "Web3 campaign management",
    text: "Build and publish guided campaigns",
    icon: Megaphone,
    image: "campaign-editor",
  },
  {
    slug: "testnet-feedback-campaigns",
    name: "Testnet feedback campaigns",
    text: "Collect reproducible test reports",
    icon: FlaskConical,
    image: "campaign-editor",
  },
  {
    slug: "community-onboarding-campaigns",
    name: "Community onboarding",
    text: "Guide members through their first steps",
    icon: Users,
    image: "audience",
  },
  {
    slug: "web3-campaign-analytics",
    name: "Web3 campaign analytics",
    text: "Track submissions and review progress",
    icon: ChartNoAxesCombined,
    image: "insights",
  },
  {
    slug: "actmodo-vs-galxe",
    name: "Actmodo vs. Galxe Quest",
    text: "Compare feedback and loyalty campaigns",
    icon: Layers3,
    image: "insights",
  },
  {
    slug: "actmodo-vs-zealy",
    name: "Actmodo vs. Zealy",
    text: "Compare community campaign workflows",
    icon: Globe,
    image: "audience",
  },
];

export function SolutionsMenu() {
  const [open, setOpen] = useState(false);
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const id = useId();
  useEffect(() => {
    if (!open) return;
    const outside = (e: PointerEvent) => {
      if (!root.current?.contains(e.target as Node)) setOpen(false);
    };
    const escape = (e: KeyboardEvent) => {
      if (e.key === "Escape") {
        setOpen(false);
        trigger.current?.focus();
      }
    };
    document.addEventListener("pointerdown", outside);
    document.addEventListener("keydown", escape);
    return () => {
      document.removeEventListener("pointerdown", outside);
      document.removeEventListener("keydown", escape);
    };
  }, [open]);
  return (
    <div
      className={s.menu}
      ref={root}
      onPointerEnter={(e) => {
        if (e.pointerType === "mouse") setOpen(true);
      }}
      onPointerLeave={(e) => {
        if (
          e.pointerType === "mouse" &&
          !root.current?.contains(document.activeElement)
        )
          setOpen(false);
      }}
      onBlur={(e) => {
        if (!e.currentTarget.contains(e.relatedTarget)) setOpen(false);
      }}
    >
      <button
        ref={trigger}
        className={s.trigger}
        aria-expanded={open}
        aria-controls={id}
        onClick={(e) =>
          setOpen(
            e.detail && window.matchMedia("(hover:hover)").matches
              ? true
              : !open,
          )
        }
      >
        Solutions <ChevronDown size={14} />
      </button>
      <div id={id} hidden={!open} className={s.flyout}>
        <div className={s.panel}>
          {["Campaign guides", "Platform comparisons"].map((group, i) => (
            <div key={group}>
              <strong>{group}</strong>
              {(i ? guides.slice(4) : guides.slice(0, 4)).map((g) => (
                <Link
                  key={g.slug}
                  href={"/" + g.slug}
                  onClick={() => setOpen(false)}
                >
                  <g.icon size={20} />
                  <span>
                    {g.name}
                    <small>{g.text}</small>
                  </span>
                </Link>
              ))}
            </div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function SolutionLinks() {
  const track = useRef<HTMLDivElement>(null);
  const [edges, setEdges] = useState([true, false]);
  function update() {
    const el = track.current;
    if (el)
      setEdges([
        el.scrollLeft < 2,
        el.scrollLeft + el.clientWidth >= el.scrollWidth - 2,
      ]);
  }
  useEffect(() => {
    const el = track.current;
    if (!el) return;
    const observer = new ResizeObserver(update);
    observer.observe(el);
    return () => observer.disconnect();
  }, []);
  function move(dir: number) {
    const el = track.current;
    if (el?.firstElementChild)
      el.scrollBy({
        left: dir * (el.firstElementChild.clientWidth + 16),
        behavior: window.matchMedia("(prefers-reduced-motion: reduce)").matches
          ? "instant"
          : "smooth",
      });
  }
  return (
    <nav aria-label="Explore solutions" className={s.catalog}>
      <div className={s.top}>
        <h2>Explore solutions</h2>
        <div>
          {[ChevronLeft, ChevronRight].map((Icon, i) => (
            <button
              key={i}
              disabled={edges[i]}
              aria-label={i ? "Next solution" : "Previous solution"}
              onClick={() => move(i ? 1 : -1)}
            >
              <Icon />
            </button>
          ))}
        </div>
      </div>
      <div className={s.track} ref={track} onScroll={update}>
        {guides.map((g) => (
          <Link className={s.card} key={g.slug} href={"/" + g.slug}>
            <div className={s.art}>
              <Image
                unoptimized
                width={600}
                height={600}
                src={"/product/" + g.image + ".png"}
                alt=""
              />
              <i>
                <g.icon />
              </i>
            </div>
            <div className={s.caption}>
              <h3>{g.name}</h3>
              <p>{g.text}</p>
              <ArrowRight size={18} />
            </div>
          </Link>
        ))}
      </div>
    </nav>
  );
}
