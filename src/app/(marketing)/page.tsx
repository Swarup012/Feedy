"use client";
import React, { useEffect } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/hooks/useAuth";
import { LandingFooter } from "@/components/ui/landing-footer";
import { ProductTour } from "./ProductTour";
import "./landing.css";

export default function LandingPage() {
  const router = useRouter();
  const { user, loading } = useAuth();
  useEffect(() => {
    // --- ORIGINAL BUSINESS LOGIC (PRESERVED) ---
    const hostname = window.location.hostname;
    const parts = hostname.split(".");

    let subdomain = null;

    // Production: company.domain.com
    if (parts.length >= 3 && !hostname.includes("localhost")) {
      subdomain = parts[0];
      if (subdomain === "www" || subdomain === "api" || subdomain === "admin") {
        subdomain = null;
      }
    }

    // Development: company.localhost:5173
    if (
      hostname.includes("localhost") &&
      parts.length > 1 &&
      parts[0] !== "localhost"
    ) {
      subdomain = parts[0];
    }

    const redirectLogic = async () => {
      // If HAS subdomain, redirect to that organization's public feedback
      // This allows users to view ANY organization's public pages
      if (!loading && subdomain) {
        try {
          const { boardService } = await import("@/services/boardService");
          const response = await boardService.getPublicBoards();
          const publicBoards = response.data.boards;

          if (publicBoards.length > 0) {
            router.push("/feedback");
            return;
          }
        } catch (error) {
          console.error("Error loading public boards:", error);
        }
      }

      // If NO subdomain and user is authenticated, go to their admin dashboard
      if (!loading && user && !subdomain) {
        router.push("/admin");
        return;
      }
    };

    redirectLogic();
  }, [user, loading, router]);

  return (
    <div className="lp-root">
      <a className="lp-skip" href="#main">
        Skip to content
      </a>

      <main id="main">
        <ProductTour />

        <section className="lp-cta lp-wrap">
          <div className="lp-cta__inner">
            <div className="lp-cta__text">
              <h2 className="type-marketing-section">Which request should your team tackle next?</h2>
              <p>Start a free feedback board. No credit card required.</p>
            </div>
            <a href="/signup" className="lp-btn">Start free</a>
          </div>
        </section>
      </main>
      <LandingFooter showCTA={false} />
    </div>
  );
}
