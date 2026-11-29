import { NextRequest, NextResponse } from "next/server";
import { getTokensFromRequest, verifyAccessToken, verifyRefreshToken } from "@/server/utils/authUtils";

const getAuthUser = async (request: Request) => {
  const { accessToken, refreshToken } = getTokensFromRequest(request);
  
  let decoded = verifyAccessToken(accessToken);
  if (!decoded && refreshToken) {
    decoded = verifyRefreshToken(refreshToken);
  }

  return decoded;
};

export async function POST(request: NextRequest) {
  try {
    const auth = await getAuthUser(request);
    if (!auth) {
      return NextResponse.json({ message: "Unauthorized" }, { status: 401 });
    }

    const formData = await request.formData();
    const file = formData.get("image") as File;

    if (!file) {
      return NextResponse.json({ message: "No file uploaded" }, { status: 400 });
    }

    // Convert file to Base64 data URL
    const buffer = await file.arrayBuffer();
    const base64String = Buffer.from(buffer).toString("base64");
    const fileType = file.type || "image/png";
    const base64Url = `data:${fileType};base64,${base64String}`;

    return NextResponse.json({ link: base64Url });
  } catch (error: any) {
    return NextResponse.json({ message: "Server error", error: error.message }, { status: 500 });
  }
}
