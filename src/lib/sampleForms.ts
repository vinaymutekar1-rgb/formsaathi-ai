// Generates clean, blank, fictional application form PNG files on a canvas
// so reviewers can test real end-to-end Gemini multimodal extraction without
// supplying any personal documents.

export interface SampleFormDefinition {
  id: string;
  title: string;
  category: string;
  description: string;
  fieldCountHint: string;
}

export const SAMPLE_FORMS: SampleFormDefinition[] = [
  {
    id: "scholarship",
    title: "Merit Scholarship Application",
    category: "Education",
    description: "Fictional blank student scholarship form with personal, academic, and bank-branch details.",
    fieldCountHint: "12 fields",
  },
  {
    id: "business-grant",
    title: "Micro-Enterprise Grant Form",
    category: "Small Business",
    description: "Fictional blank local grant request covering enterprise profile, funding need, and declaration.",
    fieldCountHint: "11 fields",
  },
  {
    id: "community-health",
    title: "Community Health Card Request",
    category: "Public Service",
    description: "Fictional blank household registration form with emergency contact and clinic preference.",
    fieldCountHint: "10 fields",
  },
];

interface DrawSection {
  heading: string;
  items: Array<
    | { kind: "line"; label: string; required?: boolean; note?: string }
    | { kind: "pair"; left: string; right: string; reqLeft?: boolean; reqRight?: boolean }
    | { kind: "box"; label: string; required?: boolean; height?: number; note?: string }
    | { kind: "choices"; label: string; options: string[]; required?: boolean }
  >;
}

const SAMPLE_LAYOUTS: Record<
  string,
  { issuer: string; title: string; subtitle: string; sections: DrawSection[]; footerNote: string }
> = {
  scholarship: {
    issuer: "SAHYADRI EDUCATION TRUST (FICTIONAL SAMPLE FORM)",
    title: "Annual Merit Scholarship Application — Form S-104",
    subtitle: "Write clearly in block letters. Fields marked * are mandatory. Attach fee receipt copy when submitting in person.",
    sections: [
      {
        heading: "SECTION 1: APPLICANT INFORMATION",
        items: [
          { kind: "line", label: "Full Legal Name (as on school certificate)", required: true },
          { kind: "pair", left: "Date of Birth (DD/MM/YYYY)", right: "Mobile Number (10 digits)", reqLeft: true, reqRight: true },
          { kind: "line", label: "Email Address", required: false, note: "Used for status updates only" },
          { kind: "choices", label: "Applicant Category", options: ["General", "OBC", "SC", "ST", "EWS"], required: true },
          { kind: "box", label: "Permanent Mailing Address (House No., Street, City, 6-digit PIN Code)", required: true, height: 64 },
        ],
      },
      {
        heading: "SECTION 2: ACADEMIC DETAILS",
        items: [
          { kind: "line", label: "Current Institution / College Name", required: true },
          { kind: "pair", left: "Course / Program Name", right: "Latest Exam Percentage (%)", reqLeft: true, reqRight: true },
          { kind: "line", label: "Annual Family Income (in INR)", required: true, note: "Enter total household gross income" },
        ],
      },
      {
        heading: "SECTION 3: STATEMENT & DECLARATION",
        items: [
          { kind: "box", label: "Why do you need this scholarship? (2 to 3 sentences)", required: false, height: 74 },
          { kind: "pair", left: "Date of Application", right: "Applicant Signature", reqLeft: true, reqRight: true },
        ],
      },
    ],
    footerNote: "Blank fictional sample for FormSaathi AI testing. Do not enter real sensitive credentials.",
  },
  "business-grant": {
    issuer: "MUNICIPAL ENTERPRISE DEVELOPMENT BOARD (SAMPLE)",
    title: "Micro-Enterprise Seed Grant Request — Form G-22",
    subtitle: "Complete all mandatory (*) fields. Estimated processing time is 14 working days after office verification.",
    sections: [
      {
        heading: "SECTION A: APPLICANT & ENTERPRISE",
        items: [
          { kind: "line", label: "Registered Business / Shop Name", required: true },
          { kind: "line", label: "Primary Owner Full Name", required: true },
          { kind: "pair", left: "Contact Phone (10 digits)", right: "Email Address", reqLeft: true, reqRight: false },
          { kind: "choices", label: "Enterprise Type", options: ["Retail", "Handicraft", "Food Service", "Repair / Services"], required: true },
          { kind: "box", label: "Operating Address with City and Postal PIN Code", required: true, height: 62 },
        ],
      },
      {
        heading: "SECTION B: GRANT REQUEST DETAILS",
        items: [
          { kind: "pair", left: "Years in Operation", right: "Requested Grant Amount (INR)", reqLeft: true, reqRight: true },
          { kind: "line", label: "Number of Current Staff / Workers", required: false },
          { kind: "box", label: "Intended Use of Grant Funds (Equipment, Raw Materials, etc.)", required: true, height: 78 },
        ],
      },
      {
        heading: "SECTION C: DECLARATION",
        items: [
          { kind: "choices", label: "I confirm all figures above are accurate", options: ["Yes, I confirm"], required: true },
          { kind: "line", label: "Authorized Applicant Signature", required: true },
        ],
      },
    ],
    footerNote: "Blank fictional sample generated locally. Contains zero real personal data.",
  },
  "community-health": {
    issuer: "CITIZEN PRIMARY CARE NETWORK (SAMPLE FORM)",
    title: "Community Health Card Registration — Form H-08",
    subtitle: "Fields marked * are required to issue a household clinic card.",
    sections: [
      {
        heading: "PART 1: HOUSEHOLD HEAD",
        items: [
          { kind: "line", label: "Full Name of Head of Household", required: true },
          { kind: "pair", left: "Date of Birth (DD/MM/YYYY)", right: "Number of Family Members", reqLeft: true, reqRight: true },
          { kind: "choices", label: "Preferred Clinic Language", options: ["English", "Hindi", "Marathi"], required: true },
          { kind: "box", label: "Residential Street Address, Landmark, City, PIN Code", required: true, height: 64 },
        ],
      },
      {
        heading: "PART 2: EMERGENCY CONTACT & CARE",
        items: [
          { kind: "pair", left: "Emergency Contact Full Name", right: "Emergency Mobile Number", reqLeft: true, reqRight: true },
          { kind: "line", label: "Preferred Nearest Neighborhood Clinic", required: true },
          { kind: "box", label: "Known Accessibility Needs or Notes (Optional)", required: false, height: 70 },
          { kind: "line", label: "Applicant Signature", required: true },
        ],
      },
    ],
    footerNote: "Blank fictional sample for demonstration only.",
  },
};

export async function generateSampleFormFile(sampleId: string): Promise<File> {
  const layout = SAMPLE_LAYOUTS[sampleId] ?? SAMPLE_LAYOUTS.scholarship;
  const width = 1000;
  const height = 1320;
  const canvas = document.createElement("canvas");
  canvas.width = width;
  canvas.height = height;
  const ctx = canvas.getContext("2d");
  if (!ctx) {
    throw new Error("Unable to generate sample form image in this browser.");
  }

  // White paper background
  ctx.fillStyle = "#FFFFFF";
  ctx.fillRect(0, 0, width, height);

  // Subtle paper border
  ctx.strokeStyle = "#CBD5E1";
  ctx.lineWidth = 2;
  ctx.strokeRect(32, 32, width - 64, height - 64);

  // Top header band
  ctx.fillStyle = "#0B1F3A";
  ctx.fillRect(32, 32, width - 64, 118);

  ctx.fillStyle = "#7DD3FC";
  ctx.font = "600 13px sans-serif";
  ctx.fillText(layout.issuer, 64, 72);

  ctx.fillStyle = "#FFFFFF";
  ctx.font = "700 26px sans-serif";
  ctx.fillText(layout.title, 64, 108);

  ctx.fillStyle = "#475569";
  ctx.font = "400 14px sans-serif";
  ctx.fillText(layout.subtitle, 64, 180);

  let y = 216;

  for (const section of layout.sections) {
    ctx.fillStyle = "#EFF6FF";
    ctx.fillRect(64, y, width - 128, 34);
    ctx.strokeStyle = "#BFDBFE";
    ctx.lineWidth = 1;
    ctx.strokeRect(64, y, width - 128, 34);
    ctx.fillStyle = "#1E3A8A";
    ctx.font = "700 14px sans-serif";
    ctx.fillText(section.heading, 78, y + 22);
    y += 58;

    for (const item of section.items) {
      if (item.kind === "line") {
        ctx.fillStyle = "#0F172A";
        ctx.font = "600 15px sans-serif";
        ctx.fillText(`${item.label}${item.required ? " *" : ""}`, 64, y);
        if (item.note) {
          ctx.fillStyle = "#64748B";
          ctx.font = "400 12px sans-serif";
          ctx.fillText(`(${item.note})`, 64, y + 18);
          y += 16;
        }
        ctx.strokeStyle = "#94A3B8";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(64, y + 28);
        ctx.lineTo(width - 64, y + 28);
        ctx.stroke();
        y += 56;
      } else if (item.kind === "pair") {
        const colWidth = (width - 128 - 40) / 2;
        ctx.fillStyle = "#0F172A";
        ctx.font = "600 15px sans-serif";
        ctx.fillText(`${item.left}${item.reqLeft ? " *" : ""}`, 64, y);
        ctx.fillText(`${item.right}${item.reqRight ? " *" : ""}`, 64 + colWidth + 40, y);
        ctx.strokeStyle = "#94A3B8";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(64, y + 28);
        ctx.lineTo(64 + colWidth, y + 28);
        ctx.moveTo(64 + colWidth + 40, y + 28);
        ctx.lineTo(width - 64, y + 28);
        ctx.stroke();
        y += 56;
      } else if (item.kind === "box") {
        const boxHeight = item.height ?? 64;
        ctx.fillStyle = "#0F172A";
        ctx.font = "600 15px sans-serif";
        ctx.fillText(`${item.label}${item.required ? " *" : ""}`, 64, y);
        ctx.strokeStyle = "#94A3B8";
        ctx.lineWidth = 1.5;
        ctx.strokeRect(64, y + 12, width - 128, boxHeight);
        y += boxHeight + 42;
      } else if (item.kind === "choices") {
        ctx.fillStyle = "#0F172A";
        ctx.font = "600 15px sans-serif";
        ctx.fillText(`${item.label}${item.required ? " *" : ""}`, 64, y);
        let x = 64;
        const optY = y + 26;
        ctx.font = "400 14px sans-serif";
        for (const opt of item.options) {
          ctx.strokeStyle = "#475569";
          ctx.lineWidth = 1.5;
          ctx.strokeRect(x, optY - 12, 14, 14);
          ctx.fillStyle = "#1E293B";
          ctx.fillText(opt, x + 22, optY);
          x += ctx.measureText(opt).width + 52;
        }
        y += 56;
      }
    }
    y += 12;
  }

  ctx.fillStyle = "#64748B";
  ctx.font = "400 12px sans-serif";
  ctx.fillText(layout.footerNote, 64, height - 56);

  const blob = await new Promise<Blob>((resolve, reject) => {
    canvas.toBlob((result) => {
      if (result) resolve(result);
      else reject(new Error("Could not encode sample form image."));
    }, "image/png");
  });

  return new File([blob], `${sampleId}-blank-sample.png`, { type: "image/png" });
}
