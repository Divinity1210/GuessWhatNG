import { NextRequest, NextResponse } from "next/server";
import { createSupabaseServiceClient } from "@/lib/supabase/server";

const STRICT_EMAIL_RE = /^[^\s@]+@[^\s@]+\.[a-zA-Z]{2,}$/;

const DISPOSABLE_EMAIL_DOMAINS = new Set([
  "kruat.com",
  "mailinator.com",
  "guerrillamail.com",
  "guerrillamailblock.com",
  "grr.la",
  "sharklasers.com",
  "pokemail.net",
  "spam4.me",
  "10minutemail.com",
  "10minutemail.net",
  "tempmail.com",
  "temp-mail.org",
  "tempmailo.com",
  "tmpmail.org",
  "tmpmail.net",
  "tmailor.com",
  "yopmail.com",
  "yopmail.fr",
  "yopmail.net",
  "trashmail.com",
  "trashmail.net",
  "getnada.com",
  "mohmal.com",
  "dispostable.com",
  "maildrop.cc",
  "fakeinbox.com",
  "throwawaymail.com",
  "mintemail.com",
  "emailondeck.com",
  "moakt.com",
  "mailnesia.com",
  "tempail.com",
  "emailfake.com",
  "crazymailing.com",
  "burnermail.io",
  "mailcatch.com",
  "tempr.email",
  "discard.email",
  "inboxbear.com",
  "dropmail.me",
  "harakirimail.com",
  "getairmail.com",
  "mail-temporaire.fr",
  "jetable.org",
  "spamgourmet.com",
  "mytemp.email",
  "internxt.com",
]);

function validateSignupEmail(cleanEmail: string): string | null {
  if (!STRICT_EMAIL_RE.test(cleanEmail)) {
    return "Please enter a valid email address (for example, name@gmail.com).";
  }
  const [localPart, domain] = cleanEmail.split("@");
  if (!localPart || !domain) {
    return "Please enter a valid email address.";
  }
  if (localPart.includes("+")) {
    return "Email aliases with '+' are not allowed. Please use your primary email address.";
  }
  if (DISPOSABLE_EMAIL_DOMAINS.has(domain)) {
    return "Temporary or disposable email services are not allowed. Please use a personal email address.";
  }
  return null;
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const {
      email,
      password,
      username,
      fullName,
      phone,
      referralCode,
      promoCode,
      turf,
    } = body;

    if (!email || !password || !username) {
      return NextResponse.json(
        { error: "Email, username, and password are required." },
        { status: 400 },
      );
    }

    const cleanUsername = String(username).trim();
    const cleanEmail = String(email).trim().toLowerCase();
    const emailValidationError = validateSignupEmail(cleanEmail);
    if (emailValidationError) {
      return NextResponse.json({ error: emailValidationError }, { status: 400 });
    }
    const rawCode = referralCode || promoCode || "";
    const cleanRef = rawCode ? String(rawCode).trim().toUpperCase() : "";
    const cleanTurf = turf ? String(turf).trim() : "Lagos (Eko)";

    const supabase = createSupabaseServiceClient();

    // Resolve referrer profile if a referral/promo code was provided
    let referrerId: string | null = null;
    if (cleanRef) {
      const { data: refProfile } = await supabase
        .from("profiles")
        .select("id, username")
        .ilike("referral_code", cleanRef)
        .maybeSingle();
      if (refProfile?.id) {
        referrerId = refProfile.id;
      }
    }

    // Check if username is already taken by a DIFFERENT email
    const { data: existingProfile } = await supabase
      .from("profiles")
      .select("id, username")
      .ilike("username", cleanUsername)
      .maybeSingle();

    if (existingProfile) {
      const { data: ownerUser } = await supabase.auth.admin.getUserById(existingProfile.id);
      if (ownerUser?.user?.email?.toLowerCase() !== cleanEmail) {
        return NextResponse.json(
          { error: `Username "@${cleanUsername}" is already taken. Try another one.` },
          { status: 409 },
        );
      }
    }

    const { data, error } = await supabase.auth.admin.createUser({
      email: cleanEmail,
      password: String(password),
      email_confirm: true,
      user_metadata: {
        username: cleanUsername,
        full_name: fullName ? String(fullName).trim() : cleanUsername,
        phone: phone ? String(phone).trim() : null,
        referral_code: cleanRef,
        turf: cleanTurf,
      },
    });

    if (error) {
      const lowerMsg = error.message.toLowerCase();
      if (
        lowerMsg.includes("already") ||
        lowerMsg.includes("exists") ||
        error.status === 422
      ) {
        return NextResponse.json(
          { error: "An account with this email already exists. Please log in instead." },
          { status: 409 },
        );
      }

      return NextResponse.json(
        { error: error.message || "Could not create account." },
        { status: 400 },
      );
    }

    if (data.user) {
      const profileUpdates: Record<string, unknown> = {};
      if (phone) profileUpdates.phone = String(phone).trim();
      if (referrerId && referrerId !== data.user.id) {
        profileUpdates.referred_by = referrerId;
      }

      if (Object.keys(profileUpdates).length > 0) {
        await supabase
          .from("profiles")
          .update(profileUpdates)
          .eq("id", data.user.id);
      }
    }

    return NextResponse.json({
      ok: true,
      userId: data.user?.id,
      email: data.user?.email,
      referredBy: referrerId,
    });
  } catch (err) {
    return NextResponse.json(
      { error: err instanceof Error ? err.message : "Failed to create account." },
      { status: 500 },
    );
  }
}
