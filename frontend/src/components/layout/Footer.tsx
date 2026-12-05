import React from 'react';
import { Link } from 'react-router-dom';
import { SunMedium } from 'lucide-react';

export const Footer: React.FC = () => (
  <footer className="border-t border-forest-900/10 bg-forest-950 text-slate-300">
    <div className="mx-auto grid max-w-7xl gap-8 px-4 py-12 sm:px-6 md:grid-cols-4">
      <div>
        <div className="flex items-center gap-2 text-white">
          <SunMedium className="h-5 w-5 text-solar-400" />
          <span className="font-display text-lg font-bold">SolarConnect</span>
        </div>
        <p className="mt-3 text-sm leading-relaxed text-slate-400">
          End-to-end rooftop solar visualization, 25-year ROI engineering, verified expert
          consultations, and peer-to-peer EV charging marketplace.
        </p>
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-solar-300">
          Solar Intelligence
        </h3>
        <ul className="mt-3 space-y-2 text-sm">
          <li>
            <Link to="/3d-design" className="hover:text-white">
              3D Rooftop Studio
            </Link>
          </li>
          <li>
            <Link to="/calculator" className="hover:text-white">
              Savings &amp; ROI Calculator
            </Link>
          </li>
          <li>
            <Link to="/rooftop-analysis" className="hover:text-white">
              Rooftop Suitability
            </Link>
          </li>
        </ul>
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-solar-300">
          Marketplace &amp; Experts
        </h3>
        <ul className="mt-3 space-y-2 text-sm">
          <li>
            <Link to="/experts" className="hover:text-white">
              1-on-1 Solar Experts
            </Link>
          </li>
          <li>
            <Link to="/ev-charging" className="hover:text-white">
              EV Charging Marketplace
            </Link>
          </li>
          <li>
            <Link to="/vendors" className="hover:text-white">
              Solar Vendors &amp; Quotes
            </Link>
          </li>
        </ul>
      </div>

      <div>
        <h3 className="text-xs font-semibold uppercase tracking-wider text-solar-300">
          Ecosystem
        </h3>
        <ul className="mt-3 space-y-2 text-sm">
          <li>
            <Link to="/schemes" className="hover:text-white">
              Subsidy &amp; Schemes
            </Link>
          </li>
          <li>
            <Link to="/installation-guide" className="hover:text-white">
              13-Stage Installation Guide
            </Link>
          </li>
          <li>
            <Link to="/community" className="hover:text-white">
              Neighbourhood Collectives
            </Link>
          </li>
        </ul>
      </div>
    </div>
    <div className="border-t border-white/10 py-4 text-center text-xs text-slate-400">
      © {new Date().getFullYear()} SolarConnect Platform. Built for clean energy adoption.
    </div>
  </footer>
);
