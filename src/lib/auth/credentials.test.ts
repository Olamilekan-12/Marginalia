import { problemsOf, safeBack, signInSchema, signUpSchema } from "./credentials";

describe("signUpSchema", () => {
  it("normalises the email", () => {
    expect(signUpSchema.parse({ email: "  Ada@Example.COM ", password: "a good password 9" }).email).toBe("ada@example.com");
  });
  it.each([
    ["short1", "Use at least 10 characters"],
    ["onlyletterslong", "Mix letters with at least one number"],
    ["12345678901234", "Mix letters with at least one number"],
    ["a1".repeat(40), "Use 72 characters or fewer"],
  ])("rejects %s", (password, message) => {
    const r = signUpSchema.safeParse({ email: "a@b.co", password });
    expect(r.success).toBe(false);
    if (!r.success) expect(problemsOf(r.error).password).toBe(message);
  });
});

describe("signInSchema and problemsOf", () => {
  it("reports one message per field", () => {
    const r = signInSchema.safeParse({ email: "nope", password: "" });
    expect(r.success).toBe(false);
    if (!r.success) expect(problemsOf(r.error)).toEqual({ email: "That does not look like an email address", password: "Enter your password" });
  });
});

describe("safeBack", () => {
  it("keeps same-site paths, query strings included", () => {
    expect(safeBack("/desk?c=1")).toBe("/desk?c=1");
  });
  it.each(["//evil.com", "/\\evil.com", "https://evil.com", "javascript:alert(1)", "desk", "", undefined, 7, null])("sends %s to the desk instead", (v) => {
    expect(safeBack(v)).toBe("/desk");
  });
});
