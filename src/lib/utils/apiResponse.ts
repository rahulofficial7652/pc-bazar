import { NextResponse } from "next/server";

export const ApiResponse = {
    success: <T>(data: T, message: string = "Success", status: number = 200) => {
        return NextResponse.json(
            { success: true, message, data },
            { status }
        );
    },
};
