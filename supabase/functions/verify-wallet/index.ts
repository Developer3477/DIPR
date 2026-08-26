// Supabase Edge Function: verify-wallet
// Implements SIWE-style challenge-response for wallet authentication
// Flow: client requests nonce -> server creates nonce + message -> client signs -> server verifies

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";
import { createClient } from "https://esm.sh/@supabase/supabase-js@2.45.4";
import { ethers } from "https://esm.sh/ethers@6.13.2";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, GET, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  const supabaseUrl = Deno.env.get("SUPABASE_URL")!;
  const supabaseKey = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") || Deno.env.get("SUPABASE_ANON_KEY")!;
  const supabase = createClient(supabaseUrl, supabaseKey);

  try {
    const url = new URL(req.url);
    const action = url.searchParams.get("action") || "nonce";

    if (action === "nonce" && req.method === "POST") {
      const { walletAddress } = await req.json();
      if (!walletAddress || !ethers.isAddress(walletAddress)) {
        return new Response(JSON.stringify({ error: "Invalid wallet address" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const nonce = crypto.randomUUID() + "-" + Date.now().toString(36);
      const issuedAt = new Date().toISOString();
      const expiresAt = new Date(Date.now() + 15 * 60 * 1000).toISOString(); // 15 min

      const domain = req.headers.get("origin") || "dipr.app";
      const message = `DIPR wants you to sign in with your Ethereum account:
${walletAddress}

Sign this message to authenticate with DIPR Registry.

URI: ${domain}
Version: 1
Chain ID: 80002
Nonce: ${nonce}
Issued At: ${issuedAt}
Expiration Time: ${expiresAt}`;

      // Store nonce
      const { error } = await supabase.from("auth_nonces").insert({
        wallet_address: walletAddress.toLowerCase(),
        nonce,
        message,
        issued_at: issuedAt,
        expires_at: expiresAt,
        used: false,
      });

      if (error) {
        console.error("Failed to store nonce:", error);
        return new Response(JSON.stringify({ error: error.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      return new Response(JSON.stringify({ nonce, message, issuedAt, expiresAt }), { headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    if (action === "verify" && req.method === "POST") {
      const { walletAddress, signature, nonce } = await req.json();
      if (!walletAddress || !signature || !nonce) {
        return new Response(JSON.stringify({ error: "Missing fields" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Fetch nonce
      const { data: nonceRecord, error } = await supabase
        .from("auth_nonces")
        .select("*")
        .eq("nonce", nonce)
        .eq("wallet_address", walletAddress.toLowerCase())
        .eq("used", false)
        .single();

      if (error || !nonceRecord) {
        return new Response(JSON.stringify({ error: "Invalid or used nonce" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Check expiry
      if (new Date(nonceRecord.expires_at) < new Date()) {
        return new Response(JSON.stringify({ error: "Nonce expired" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Verify signature
      try {
        const recovered = ethers.verifyMessage(nonceRecord.message, signature);
        if (recovered.toLowerCase() !== walletAddress.toLowerCase()) {
          return new Response(JSON.stringify({ error: "Signature does not match wallet" }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
        }
      } catch (e) {
        return new Response(JSON.stringify({ error: `Signature verification failed: ${e.message}` }), { status: 401, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      // Mark used
      await supabase.from("auth_nonces").update({ used: true }).eq("id", nonceRecord.id);

      // In production, create JWT or session here
      // For MVP, return success with wallet
      return new Response(
        JSON.stringify({
          verified: true,
          walletAddress: walletAddress.toLowerCase(),
          message: "Wallet ownership verified",
          timestamp: new Date().toISOString(),
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    return new Response(JSON.stringify({ error: "Invalid action" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  } catch (err) {
    console.error("verify-wallet error:", err);
    return new Response(JSON.stringify({ error: err.message }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
