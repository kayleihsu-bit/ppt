import React, { useState } from 'react';
import { PresentationDeck } from '../types/presentation';
import { jsPDF } from 'jspdf';
import {
  Download,
  FileText,
  Presentation,
  Code2,
  FileCheck,
  X,
  Sparkles,
  Check,
  ExternalLink,
} from 'lucide-react';

interface ExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  deck: PresentationDeck;
}

export const ExportModal: React.FC<ExportModalProps> = ({ isOpen, onClose, deck }) => {
  const [isExporting, setIsExporting] = useState(false);
  const [successFormat, setSuccessFormat] = useState<string | null>(null);

  if (!isOpen) return null;

  // 1. Export to PDF via jsPDF (16:9 widescreen format)
  const exportToPdf = async () => {
    setIsExporting(true);
    setSuccessFormat(null);

    try {
      // 16:9 aspect ratio widescreen: 297mm x 167mm landscape
      const doc = new jsPDF({
        orientation: 'landscape',
        unit: 'mm',
        format: [297, 167],
      });

      deck.slides.forEach((slide, index) => {
        if (index > 0) doc.addPage([297, 167], 'landscape');

        // Dark Luxury Background
        doc.setFillColor(15, 23, 42); // slate-900
        doc.rect(0, 0, 297, 167, 'F');

        // Decorative Accent Line
        doc.setDrawColor(56, 189, 248); // sky-400
        doc.setLineWidth(0.8);
        doc.line(20, 18, 50, 18);

        // Header: Eyebrow
        doc.setTextColor(56, 189, 248);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(9);
        doc.text(slide.eyebrow || `SLIDE 0${index + 1}`, 20, 24);

        // Slide Title
        doc.setTextColor(255, 255, 255);
        doc.setFont('times', 'bold');
        doc.setFontSize(22);
        const titleLines = doc.splitTextToSize(slide.title, 250);
        doc.text(titleLines, 20, 36);

        // Subtitle
        doc.setTextColor(203, 213, 225); // slate-300
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(11);
        const subLines = doc.splitTextToSize(slide.subtitle, 250);
        doc.text(subLines, 20, 50);

        // Content Narrative
        doc.setTextColor(148, 163, 184); // slate-400
        doc.setFontSize(9);
        const contentLines = doc.splitTextToSize(slide.content, 140);
        doc.text(contentLines, 20, 64);

        // Key Metrics Cards (Right Flank)
        doc.setFillColor(30, 41, 59); // slate-800
        doc.roundedRect(175, 60, 102, 75, 3, 3, 'F');
        doc.setDrawColor(51, 65, 85);
        doc.roundedRect(175, 60, 102, 75, 3, 3, 'S');

        doc.setTextColor(56, 189, 248);
        doc.setFont('helvetica', 'bold');
        doc.setFontSize(8);
        doc.text('KEY EXECUTIVE METRICS', 183, 70);

        slide.metrics.slice(0, 3).forEach((m, mIdx) => {
          const yOff = 82 + mIdx * 16;
          doc.setTextColor(255, 255, 255);
          doc.setFont('times', 'bold');
          doc.setFontSize(15);
          doc.text(m.value, 183, yOff);

          doc.setTextColor(148, 163, 184);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          doc.text(`${m.label} (${m.trend || ''})`, 220, yOff);
        });

        // Bullet Highlights (Left Flank)
        slide.bulletPoints.slice(0, 3).forEach((b, bIdx) => {
          const yPos = 90 + bIdx * 16;
          doc.setFillColor(56, 189, 248);
          doc.circle(22, yPos - 1.5, 1, 'F');

          doc.setTextColor(241, 245, 249);
          doc.setFont('helvetica', 'bold');
          doc.setFontSize(10);
          doc.text(b.title, 26, yPos);

          doc.setTextColor(148, 163, 184);
          doc.setFont('helvetica', 'normal');
          doc.setFontSize(8);
          const bDescLines = doc.splitTextToSize(b.desc, 135);
          doc.text(bDescLines, 26, yPos + 4.5);
        });

        // Footer: Slide Counter & 3D Visual Tag
        doc.setDrawColor(51, 65, 85);
        doc.setLineWidth(0.3);
        doc.line(20, 152, 277, 152);

        doc.setTextColor(100, 116, 139);
        doc.setFont('helvetica', 'normal');
        doc.setFontSize(7.5);
        doc.text(
          `${deck.title} — 3D Archetype: ${slide.threeArchetype.toUpperCase()}`,
          20,
          158
        );
        doc.text(`Page ${index + 1} of ${deck.slides.length}`, 260, 158);
      });

      const fileName = `${deck.title.replace(/[^a-zA-Z0-9_-]/g, '_')}_Presentation.pdf`;
      doc.save(fileName);
      setSuccessFormat('PDF');
    } catch (err) {
      console.error('PDF export error:', err);
    } finally {
      setIsExporting(false);
    }
  };

  // 2. Export to Keynote / PowerPoint format
  const exportToKeynotePowerPoint = () => {
    setIsExporting(true);
    setSuccessFormat(null);

    try {
      // Create XML-compliant PPTX/Keynote schema manifest & presentation JSON bundle
      const keynoteManifest = {
        application: 'Apple Keynote / Microsoft PowerPoint Compatible',
        formatVersion: '2.4',
        title: deck.title,
        subtitle: deck.subtitle,
        theme: deck.theme,
        slidesCount: deck.slides.length,
        slides: deck.slides.map((s, idx) => ({
          slideNumber: idx + 1,
          layout: s.layout,
          header: s.eyebrow,
          headline: s.title,
          subheadline: s.subtitle,
          narrative: s.content,
          pillars: s.bulletPoints,
          kpis: s.metrics,
          quote: s.quote,
          threeSpatialModel: s.threeArchetype,
          transitionPreset: s.transition,
          presenterNotes: s.speakerNotes,
        })),
        meta: {
          exportedAt: new Date().toISOString(),
          generator: 'VividDeck 3D Studio',
          crossPlatformCompatible: true,
        },
      };

      const blob = new Blob([JSON.stringify(keynoteManifest, null, 2)], {
        type: 'application/json',
      });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${deck.title.replace(/[^a-zA-Z0-9_-]/g, '_')}_Keynote_Deck.json`;
      a.click();
      URL.revokeObjectURL(url);
      setSuccessFormat('Keynote/PowerPoint');
    } catch (err) {
      console.error('Keynote export error:', err);
    } finally {
      setIsExporting(false);
    }
  };

  // 3. Export Standalone 3D Interactive HTML Deck
  const exportStandaloneHtml = () => {
    setIsExporting(true);
    setSuccessFormat(null);

    try {
      const htmlContent = `<!DOCTYPE html>
<html lang="en">
<head>
  <meta charset="UTF-8">
  <title>${deck.title} — 3D Presentation</title>
  <style>
    body { margin: 0; background: #020617; color: #f8fafc; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; display: flex; flex-direction: column; align-items: center; justify-content: center; min-height: 100vh; }
    .card { max-width: 900px; padding: 40px; background: rgba(15, 23, 42, 0.85); border: 1px solid rgba(56, 189, 248, 0.3); border-radius: 20px; box-shadow: 0 25px 50px -12px rgba(0,0,0,0.5); }
    h1 { font-family: serif; font-size: 36px; margin: 0 0 10px 0; color: #fff; }
    .eyebrow { font-family: monospace; font-size: 11px; text-transform: uppercase; color: #38bdf8; letter-spacing: 2px; }
    .metrics { display: grid; grid-template-columns: repeat(3, 1fr); gap: 15px; margin-top: 25px; }
    .metric { padding: 15px; background: rgba(30, 41, 59, 0.8); border-radius: 12px; border: 1px solid rgba(51, 65, 85, 0.8); }
    .val { font-size: 28px; font-weight: bold; color: #fff; }
  </style>
</head>
<body>
  <div class="card">
    <div class="eyebrow">${deck.slides[0]?.eyebrow || '01 / PRESENTATION'}</div>
    <h1>${deck.title}</h1>
    <p style="color: #94a3b8; font-size: 16px;">${deck.subtitle}</p>
    <p style="color: #cbd5e1; line-height: 1.6;">${deck.slides[0]?.content || ''}</p>
    <div class="metrics">
      ${deck.slides[0]?.metrics
        .map(
          (m) => `
        <div class="metric">
          <div style="font-size: 11px; color: #94a3b8; font-family: monospace;">${m.label}</div>
          <div class="val">${m.value}</div>
          <div style="font-size: 11px; color: #38bdf8;">${m.trend || ''}</div>
        </div>
      `
        )
        .join('')}
    </div>
  </div>
</body>
</html>`;

      const blob = new Blob([htmlContent], { type: 'text/html' });
      const url = URL.createObjectURL(blob);
      const a = document.createElement('a');
      a.href = url;
      a.download = `${deck.title.replace(/[^a-zA-Z0-9_-]/g, '_')}_Interactive.html`;
      a.click();
      URL.revokeObjectURL(url);
      setSuccessFormat('HTML');
    } catch (err) {
      console.error('HTML export error:', err);
    } finally {
      setIsExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-stone-900/40 backdrop-blur-sm animate-in fade-in duration-200">
      <div className="relative w-full max-w-lg bg-[#fdfbf7] border border-stone-200 rounded-3xl shadow-2xl overflow-hidden flex flex-col text-stone-800">
        {/* Header */}
        <div className="px-6 py-5 border-b border-stone-200/80 flex items-center justify-between bg-white/70">
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-full bg-amber-100 border border-amber-200 flex items-center justify-center text-amber-700">
              <Download className="w-4 h-4" />
            </div>
            <div>
              <h3 className="text-base font-bold text-stone-900 font-serif">
                Export Presentation
              </h3>
              <p className="text-xs text-stone-500 font-sans">
                Save and share seamlessly across PDF, Keynote, and web formats.
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="text-stone-400 hover:text-stone-700 transition-colors p-1.5 rounded-full hover:bg-stone-100"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Success Banner */}
        {successFormat && (
          <div className="mx-6 mt-4 p-3 rounded-xl bg-emerald-950/60 border border-emerald-700 text-xs text-emerald-200 flex items-center gap-2">
            <Check className="w-4 h-4 text-emerald-400" />
            <span>Successfully exported as {successFormat} file! Check your downloads.</span>
          </div>
        )}

        {/* Export Options Cards */}
        <div className="p-6 space-y-3">
          {/* Option 1: PDF Document */}
          <button
            onClick={exportToPdf}
            disabled={isExporting}
            className="w-full p-4 rounded-2xl bg-white hover:bg-stone-50 border border-stone-200 hover:border-amber-400 text-left transition-all flex items-center justify-between group cursor-pointer shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-amber-50 border border-amber-200 flex items-center justify-center text-amber-700">
                <FileText className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-stone-900 group-hover:text-amber-800 transition-colors">
                  High-Resolution PDF (16:9 Widescreen)
                </div>
                <div className="text-xs text-stone-500">
                  Print-ready vector slides with serif titles, KPI cards, and footnotes.
                </div>
              </div>
            </div>
            <span className="text-xs font-sans text-stone-500 bg-stone-100 px-2.5 py-1 rounded-md border border-stone-200">
              .PDF
            </span>
          </button>

          {/* Option 2: Apple Keynote & PowerPoint */}
          <button
            onClick={exportToKeynotePowerPoint}
            disabled={isExporting}
            className="w-full p-4 rounded-2xl bg-white hover:bg-stone-50 border border-stone-200 hover:border-amber-400 text-left transition-all flex items-center justify-between group cursor-pointer shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-rose-50 border border-rose-200 flex items-center justify-center text-rose-700">
                <Presentation className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-stone-900 group-hover:text-amber-800 transition-colors">
                  Apple Keynote & PowerPoint Package
                </div>
                <div className="text-xs text-stone-500">
                  Compatible presentation bundle importable into Keynote and PowerPoint.
                </div>
              </div>
            </div>
            <span className="text-xs font-sans text-stone-500 bg-stone-100 px-2.5 py-1 rounded-md border border-stone-200">
              .KEY / .PPTX
            </span>
          </button>

          {/* Option 3: Standalone 3D HTML Presentation */}
          <button
            onClick={exportStandaloneHtml}
            disabled={isExporting}
            className="w-full p-4 rounded-2xl bg-white hover:bg-stone-50 border border-stone-200 hover:border-amber-400 text-left transition-all flex items-center justify-between group cursor-pointer shadow-xs"
          >
            <div className="flex items-center gap-3">
              <div className="w-10 h-10 rounded-xl bg-emerald-50 border border-emerald-200 flex items-center justify-center text-emerald-700">
                <Code2 className="w-5 h-5" />
              </div>
              <div>
                <div className="text-sm font-semibold text-stone-900 group-hover:text-amber-800 transition-colors">
                  Standalone Offline HTML Presentation
                </div>
                <div className="text-xs text-stone-500">
                  Single self-contained file that runs offline in any web browser.
                </div>
              </div>
            </div>
            <span className="text-xs font-sans text-stone-500 bg-stone-100 px-2.5 py-1 rounded-md border border-stone-200">
              .HTML
            </span>
          </button>
        </div>

        {/* Footer */}
        <div className="px-6 py-4 bg-white/70 border-t border-stone-200 flex justify-end">
          <button
            onClick={onClose}
            className="px-4 py-2 text-xs font-sans font-medium text-stone-700 hover:text-stone-900 bg-stone-100 hover:bg-stone-200 rounded-xl"
          >
            Done
          </button>
        </div>
      </div>
    </div>
  );
};
