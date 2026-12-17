import React from 'react'
import { LandingNavbar } from './landing/LandingNavbar'
import { HeroSection } from './landing/HeroSection'
import { MontageShowcase } from './landing/MontageShowcase'
import { FeaturesBento } from './landing/FeaturesBento'
import { FaqSection } from './landing/FaqSection'
import { StoryAndVersionSection } from './landing/StoryAndVersionSection'

export const LandingPage: React.FC = () => {
  return (
    <div className="min-h-screen bg-white text-slate-900 selection:bg-slate-200 selection:text-slate-900 font-sans antialiased">
      {/* Top Navbar */}
      <LandingNavbar />

      {/* Main Content */}
      <main>
        {/* Hero Section */}
        <HeroSection />

        {/* Workspace Canvas Preview */}
        <MontageShowcase />

        {/* Core Features */}
        <FeaturesBento />

        {/* Q&A Accordion */}
        <FaqSection />

        {/* Philosophy, CTA & Footer */}
        <StoryAndVersionSection />
      </main>
    </div>
  )
}
