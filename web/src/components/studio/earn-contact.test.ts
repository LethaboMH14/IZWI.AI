import { describe, expect, it } from "vitest";
import { isEnquiryEmail } from "./earn-contact";

describe("licensing enquiry reply contact", () => {
  it("offers an email reply only for email-shaped contacts", () => {
    expect(isEnquiryEmail("producer@example.org")).toBe(true);
    expect(isEnquiryEmail("+27 82 123 4567")).toBe(false);
    expect(isEnquiryEmail("producer@localhost")).toBe(false);
    expect(isEnquiryEmail("producer @example.org")).toBe(false);
  });
});
