"use client";

import { useRef, useEffect, useLayoutEffect } from "react";
import Link from "next/link";
import { motion, useMotionValue, useSpring, useTransform } from "framer-motion";
import gsap from "gsap";
import { ScrollTrigger } from "gsap/ScrollTrigger";
import { useGSAP } from "@gsap/react";
import styles from "./page.module.css";
import Lenis from "lenis";

gsap.registerPlugin(ScrollTrigger);

import ProcessFlowSection from "@/components/ProcessFlowSection";
import SolutionsSection from "@/components/SolutionsSection";
import FeaturedSpotlightSection from "@/components/FeaturedSpotlightSection";
import ConsultationBannerSection from "@/components/ConsultationBannerSection";
import ValuePropSection from "@/components/ValuePropSection";
import InstitutionTrustSection from "@/components/InstitutionTrustSection";
import PremiumFooter from "@/components/PremiumFooter";

const HERO_VIDEO_SRC = "/hero_video_optimized.mp4";

export default function Home() {
  const containerRef = useRef<HTMLDivElement>(null);
  const heroVideoRef = useRef<HTMLVideoElement>(null);
  const mediaWrapperRef = useRef<HTMLDivElement>(null);
  const heroSectionRef = useRef<HTMLDivElement>(null);
  const heroGlassPanelRef = useRef<HTMLDivElement>(null);
  const heroSubtitleRef = useRef<HTMLParagraphElement>(null);
  const heroCtaWrapperRef = useRef<HTMLDivElement>(null);

  const scrollToTargetHash = (smooth = true) => {
    if (typeof window === "undefined") return false;
    const targetHash = window.location.hash || sessionStorage.getItem("scroll_target_hash");
    if (!targetHash) return false;

    const targetId = targetHash.replace(/^#/, "");
    const targetEl = document.getElementById(targetId);
    if (!targetEl) return false;

    const lenis = (window as any).__lenis;
    if (lenis) {
      lenis.scrollTo(targetEl, {
        offset: -80,
        immediate: !smooth,
        duration: smooth ? 0.9 : 0,
      });
    } else {
      const top = targetEl.getBoundingClientRect().top + window.pageYOffset - 80;
      window.scrollTo({ top, behavior: smooth ? "smooth" : "auto" });
    }
    return true;
  };

  useLayoutEffect(() => {
    ScrollTrigger.clearScrollMemory("manual");
    const hasHash = Boolean(
      (typeof window !== "undefined" && window.location.hash) ||
      (typeof window !== "undefined" && sessionStorage.getItem("scroll_target_hash"))
    );
    if (!hasHash) {
      window.scrollTo(0, 0);
    }

    return () => {
      ScrollTrigger.getAll().forEach((trigger) => trigger.kill(true));
      ScrollTrigger.clearScrollMemory("manual");
      document.documentElement.classList.remove("lenis", "lenis-smooth", "lenis-stopped", "lenis-scrolling");
      document.body.classList.remove("lenis", "lenis-smooth", "lenis-stopped", "lenis-scrolling");
    };
  }, []);

  useEffect(() => {
    const lenis = new Lenis({
      duration: 1.2,
      easing: (t) => Math.min(1, 1.001 - Math.pow(2, -10 * t)),
      orientation: "vertical",
      gestureOrientation: "vertical",
      smoothWheel: true,
      wheelMultiplier: 1.0,
      touchMultiplier: 1.5,
    });

    (window as any).__lenis = lenis;
    lenis.on("scroll", ScrollTrigger.update);

    const targetHash = window.location.hash || sessionStorage.getItem("scroll_target_hash");
    if (targetHash) {
      setTimeout(() => {
        scrollToTargetHash(false);
      }, 50);
    } else {
      lenis.scrollTo(0, { immediate: true });
    }

    const updateTicker = (time: number) => {
      lenis.raf(time * 1000);
    };
    gsap.ticker.add(updateTicker);
    gsap.ticker.lagSmoothing(0);

    return () => {
      delete (window as any).__lenis;
      gsap.ticker.remove(updateTicker);
      lenis.off("scroll", ScrollTrigger.update);
      lenis.destroy();
    };
  }, []);

  useEffect(() => {
    const handleHashChange = () => {
      scrollToTargetHash(true);
    };
    window.addEventListener("hashchange", handleHashChange);
    return () => window.removeEventListener("hashchange", handleHashChange);
  }, []);

  useEffect(() => {
    const refresh = () => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
      const targetHash = window.location.hash || sessionStorage.getItem("scroll_target_hash");
      if (targetHash) {
        scrollToTargetHash(true);
        sessionStorage.removeItem("scroll_target_hash");
      }
    };
    const firstTimer = setTimeout(refresh, 100);
    const secondTimer = setTimeout(refresh, 600);
    window.addEventListener("load", refresh);
    return () => {
      clearTimeout(firstTimer);
      clearTimeout(secondTimer);
      window.removeEventListener("load", refresh);
    };
  }, []);

  useEffect(() => {
    const refresh = () => {
      ScrollTrigger.sort();
      ScrollTrigger.refresh();
    };
    const timers = [
      setTimeout(refresh, 200),
      setTimeout(refresh, 500),
      setTimeout(refresh, 1000),
      setTimeout(refresh, 2000),
    ];
    window.addEventListener("load", refresh);
    window.addEventListener("resize", refresh);
    return () => {
      timers.forEach(clearTimeout);
      window.removeEventListener("load", refresh);
      window.removeEventListener("resize", refresh);
    };
  }, []);

  const mouseX = useMotionValue(0);
  const mouseY = useMotionValue(0);
  const springConfig = { stiffness: 100, damping: 22, mass: 0.5 };
  const layer1X = useSpring(useTransform(mouseX, [-0.5, 0.5], [35, -35]), springConfig);
  const layer1Y = useSpring(useTransform(mouseY, [-0.5, 0.5], [35, -35]), springConfig);
  const layer2X = useSpring(useTransform(mouseX, [-0.5, 0.5], [-20, 20]), springConfig);
  const layer2Y = useSpring(useTransform(mouseY, [-0.5, 0.5], [-20, 20]), springConfig);

  useEffect(() => {
    if (heroVideoRef.current) {
      heroVideoRef.current.play().catch(() => {});
    }
  }, []);

  useGSAP(
    () => {
      const isReduced = window.matchMedia("(prefers-reduced-motion: reduce)").matches;
      const heroTl = gsap.timeline();

      if (isReduced) {
        if (heroGlassPanelRef.current) {
          heroTl.fromTo(heroGlassPanelRef.current, { opacity: 0 }, { opacity: 1, duration: 1.2, ease: "power2.out" });
        }
      } else {
        if (heroGlassPanelRef.current) {
          heroTl.fromTo(
            heroGlassPanelRef.current,
            { opacity: 0, scale: 0.95 },
            { opacity: 1, scale: 1, duration: 0.8, ease: "power3.out" }
          );
        }
        if (heroSubtitleRef.current) {
          heroTl.fromTo(
            heroSubtitleRef.current,
            { opacity: 0, y: 15 },
            { opacity: 1, y: 0, duration: 0.6, ease: "power2.out" },
            "-=0.4"
          );
        }
        if (heroCtaWrapperRef.current) {
          heroTl.fromTo(
            heroCtaWrapperRef.current,
            { opacity: 0, x: -20 },
            { opacity: 1, x: 0, duration: 0.5, ease: "power3.out" },
            "-=0.4"
          );
        }
      }

      const isMobile = window.matchMedia("(max-width: 768px)").matches;
      if (mediaWrapperRef.current && heroSectionRef.current && !isMobile) {
        gsap.to(mediaWrapperRef.current, {
          yPercent: 15,
          ease: "none",
          scrollTrigger: {
            trigger: heroSectionRef.current,
            start: "top top",
            end: "bottom top",
            scrub: true,
          },
        });
      }
    },
    { scope: containerRef }
  );

  return (
    <div ref={containerRef} className={styles.pageWrapper}>
      <main className={styles.mainContent}>
        <section ref={heroSectionRef} className={styles.heroSection}>
          <div ref={mediaWrapperRef} className={styles.heroVideo}>
            <video
              ref={heroVideoRef}
              src={HERO_VIDEO_SRC}
              className={styles.heroMediaChild}
              autoPlay
              muted
              loop
              playsInline
              preload="auto"
            />
          </div>

          <div className={styles.heroOverlay} />

          <motion.div style={{ x: layer1X, y: layer1Y, top: "15%", right: "20%" }} className={styles.floatingIcon}>
            <svg xmlns="http://www.w3.org/2000/svg" width="56" height="56" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M22 12h-4l-3 9L9 3l-3 9H2" />
            </svg>
          </motion.div>

          <motion.div style={{ x: layer2X, y: layer2Y, bottom: "25%", left: "10%" }} className={styles.floatingIcon}>
            <svg xmlns="http://www.w3.org/2000/svg" width="44" height="44" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M5 12h14M12 5v14" />
            </svg>
          </motion.div>

          <motion.div style={{ x: layer1X, y: layer1Y, bottom: "15%", right: "15%" }} className={styles.floatingIcon}>
            <svg xmlns="http://www.w3.org/2000/svg" width="36" height="36" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="m10.5 20.5 10-10a4.95 4.95 0 1 0-7-7l-10 10a4.95 4.95 0 1 0 7 7Z" />
              <path d="m8.5 11.5 7 7" />
            </svg>
          </motion.div>

          <motion.div style={{ x: layer2X, y: layer2Y, top: "20%", left: "45%" }} className={styles.floatingIcon}>
            <svg xmlns="http://www.w3.org/2000/svg" width="40" height="40" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.5" strokeLinecap="round" strokeLinejoin="round">
              <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10Z" />
              <path d="M12 8v8M9 12h6" />
            </svg>
          </motion.div>

          <div ref={heroGlassPanelRef} className={styles.heroGlassPanel}>
            <h1 className={styles.heroTitle}>
              Build a simulation centre your faculty can use every day.
            </h1>

            <p ref={heroSubtitleRef} className={styles.heroSubtitle}>
              MedicoValley helps medical colleges, nursing institutes and hospitals plan skills labs, choose simulators, train faculty and keep sessions running after installation.
            </p>

            <div ref={heroCtaWrapperRef} className={styles.heroCtaWrapper}>
              <Link href="/contact-us" style={{ textDecoration: "none" }}>
                <button className={styles.ctaButton}>
                  <span>Request a Free Consultation</span>
                  <svg xmlns="http://www.w3.org/2000/svg" width="18" height="18" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.5" strokeLinecap="round" strokeLinejoin="round">
                    <path d="M5 12h14M12 5l7 7-7 7" />
                  </svg>
                </button>
              </Link>
              <Link href="/products" className={styles.secondaryCtaButton}>
                Explore Products
              </Link>
            </div>
          </div>
        </section>

        <div className={styles.homeAfterHero}>
          <ProcessFlowSection />
        </div>
        <SolutionsSection />
        <FeaturedSpotlightSection />
        <InstitutionTrustSection />
        <ValuePropSection />
        <ConsultationBannerSection />
      </main>

      <PremiumFooter />
    </div>
  );
}
