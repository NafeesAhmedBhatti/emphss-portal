import { NextRequest, NextResponse } from "next/server";
import fs from "node:fs";
import os from "node:os";
import path from "node:path";
import { prisma } from "@/lib/prisma";
import { isLocalFeeSandboxEnabled } from "@/lib/local-fee-sandbox";
import { checkRateLimit, getClientIp } from "@/lib/rate-limit";

const STORE_PATH = path.join(os.tmpdir(), "emphss-local-admissions-v1.json");

export async function GET(request: NextRequest) {
  const ip = getClientIp(request);
  const rl = await checkRateLimit(`adm-status:${ip}`, 15, 15 * 60_000);
  if (!rl.allowed) {
    return NextResponse.json(
      {
        error:
          "Too many status checks. Kindly wait a few minutes before trying again.",
      },
      {
        status: 429,
        headers: {
          "Cache-Control": "private, no-store",
          "Retry-After": String(rl.retryAfterSec),
        },
      }
    );
  }

  const { searchParams } = new URL(request.url);
  const enquiryNo = String(searchParams.get("enquiryNo") || "")
    .trim()
    .toUpperCase();
  const mobile = String(searchParams.get("mobile") || "")
    .replace(/\D/g, "")
    .slice(-10);

  if (!enquiryNo || mobile.length !== 10) {
    return NextResponse.json(
      { error: "Please enter both Enquiry Number and 10-digit Mobile Number." },
      { status: 400 }
    );
  }

  if (isLocalFeeSandboxEnabled()) {
    try {
      const list = fs.existsSync(STORE_PATH)
        ? JSON.parse(fs.readFileSync(STORE_PATH, "utf8"))
        : [];
      const found = Array.isArray(list)
        ? list.find(
            (i: { enquiryNo?: string; mobileNumber?: string }) =>
              String(i.enquiryNo || "").toUpperCase() === enquiryNo &&
              String(i.mobileNumber || "").slice(-10) === mobile
          )
        : null;
      if (!found) {
        return NextResponse.json(
          { error: "No admission enquiry found with those details." },
          { status: 404 }
        );
      }
      return NextResponse.json(
        {
          enquiry: {
            enquiryNo: found.enquiryNo,
            sessionYear: found.sessionYear,
            studentName: found.studentName,
            fatherName: found.fatherName,
            applyingClass: found.applyingClass,
            status: found.status,
            approvedAt: found.approvedAt || null,
            createdAt: found.createdAt,
          },
        },
        { headers: { "Cache-Control": "private, no-store" } }
      );
    } catch {
      return NextResponse.json(
        { error: "Unable to check status." },
        { status: 500 }
      );
    }
  }

  const found = await prisma.admissionEnquiry.findFirst({
    where: {
      enquiryNo: { equals: enquiryNo, mode: "insensitive" },
      mobileNumber: mobile,
    },
    select: {
      enquiryNo: true,
      sessionYear: true,
      studentName: true,
      fatherName: true,
      applyingClass: true,
      status: true,
      approvedAt: true,
      createdAt: true,
    },
  });

  if (!found) {
    return NextResponse.json(
      { error: "No admission enquiry found with those details." },
      { status: 404 }
    );
  }

  return NextResponse.json(
    {
      enquiry: {
        ...found,
        approvedAt: found.approvedAt ? found.approvedAt.toISOString() : null,
        createdAt: found.createdAt.toISOString(),
      },
    },
    { headers: { "Cache-Control": "private, no-store" } }
  );
}
