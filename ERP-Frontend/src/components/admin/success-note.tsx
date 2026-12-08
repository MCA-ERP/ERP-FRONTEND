"use client";

import { Toast } from "./toast";

/** The message after something is saved or deleted, shown as a toast. */
export const SuccessNote = ({ text }: { text: string }) => (text ? <Toast>{text}</Toast> : null);
