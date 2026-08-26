// Supabase Edge Function: upload-ipfs
// Secure backend for IPFS uploads - protects Pinata JWT from frontend
// Deploy with: supabase functions deploy upload-ipfs --no-verify-jwt (or with JWT depending on policy)
// Set secrets: supabase secrets set PINATA_JWT=your_jwt --project-ref your-ref

import { serve } from "https://deno.land/std@0.168.0/http/server.ts";

const corsHeaders = {
  "Access-Control-Allow-Origin": "*",
  "Access-Control-Allow-Headers": "authorization, x-client-info, apikey, content-type",
  "Access-Control-Allow-Methods": "POST, OPTIONS",
};

serve(async (req) => {
  if (req.method === "OPTIONS") {
    return new Response("ok", { headers: corsHeaders });
  }

  try {
    const pinataJWT = Deno.env.get("PINATA_JWT");
    const pinataGateway = Deno.env.get("PINATA_GATEWAY") || "gateway.pinata.cloud";

    if (!pinataJWT) {
      return new Response(
        JSON.stringify({ error: "PINATA_JWT not configured in Edge Function secrets. Set via supabase secrets set PINATA_JWT=... " }),
        { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    const contentType = req.headers.get("content-type") || "";

    // JSON metadata upload
    if (contentType.includes("application/json")) {
      const body = await req.json();
      if (body.type !== "json" || !body.data) {
        return new Response(JSON.stringify({ error: "Invalid JSON payload" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const jsonData = body.data;

      // Upload JSON to Pinata
      const pinataRes = await fetch("https://api.pinata.cloud/pinning/pinJSONToIPFS", {
        method: "POST",
        headers: {
          "Content-Type": "application/json",
          "Authorization": `Bearer ${pinataJWT}`,
        },
        body: JSON.stringify({
          pinataContent: jsonData,
          pinataMetadata: {
            name: `DIPR-metadata-${jsonData.contentHash || Date.now()}.json`,
            keyvalues: {
              app: "DIPR",
              contentHash: jsonData.contentHash || "",
              creator: jsonData.creatorAddress || "",
            },
          },
        }),
      });

      if (!pinataRes.ok) {
        const errText = await pinataRes.text();
        console.error("Pinata JSON upload failed:", errText);
        return new Response(JSON.stringify({ error: `Pinata JSON upload failed: ${errText}` }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
      }

      const pinataData = await pinataRes.json();
      const cid = pinataData.IpfsHash;

      return new Response(
        JSON.stringify({
          cid,
          ipfsUri: `ipfs://${cid}`,
          gatewayUrl: `https://${pinataGateway}/ipfs/${cid}`,
          size: JSON.stringify(jsonData).length,
        }),
        { headers: { ...corsHeaders, "Content-Type": "application/json" } }
      );
    }

    // File upload (multipart/form-data)
    const formData = await req.formData();
    const file = formData.get("file") as File | null;

    if (!file) {
      return new Response(JSON.stringify({ error: "No file provided" }), { status: 400, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    // Prepare form for Pinata
    const pinataForm = new FormData();
    pinataForm.append("file", file, file.name);

    const metadata = JSON.stringify({
      name: file.name,
      keyvalues: {
        app: "DIPR",
        fileName: file.name,
        fileSize: file.size.toString(),
      },
    });
    pinataForm.append("pinataMetadata", metadata);

    const options = JSON.stringify({
      cidVersion: 1,
    });
    pinataForm.append("pinataOptions", options);

    const pinataRes = await fetch("https://api.pinata.cloud/pinning/pinFileToIPFS", {
      method: "POST",
      headers: {
        "Authorization": `Bearer ${pinataJWT}`,
      },
      body: pinataForm,
    });

    if (!pinataRes.ok) {
      const errText = await pinataRes.text();
      console.error("Pinata file upload failed:", errText);
      return new Response(JSON.stringify({ error: `Pinata file upload failed: ${errText}` }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
    }

    const pinataData = await pinataRes.json();
    const cid = pinataData.IpfsHash;

    return new Response(
      JSON.stringify({
        cid,
        ipfsUri: `ipfs://${cid}`,
        gatewayUrl: `https://${pinataGateway}/ipfs/${cid}`,
        size: file.size,
        name: file.name,
      }),
      { headers: { ...corsHeaders, "Content-Type": "application/json" } }
    );
  } catch (err) {
    console.error("upload-ipfs error:", err);
    return new Response(JSON.stringify({ error: err.message || "Internal server error" }), { status: 500, headers: { ...corsHeaders, "Content-Type": "application/json" } });
  }
});
