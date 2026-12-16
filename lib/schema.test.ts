import { describe, expect, it } from "vitest";
import Ajv2020 from "ajv/dist/2020";
import addFormats from "ajv-formats";
import dashboardData from "@/public/data/dashboard.json";
import schema from "@/schema/dashboard.schema.json";

describe("dashboard.json contra el esquema compartido", () => {
  it("es válido", () => {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const valid = validate(dashboardData);
    expect(validate.errors).toBeNull();
    expect(valid).toBe(true);
  });

  it("rechaza un dataset con semana inválida", () => {
    const ajv = new Ajv2020({ allErrors: true, strict: false });
    addFormats(ajv);
    const validate = ajv.compile(schema);
    const invalid = structuredClone(dashboardData);
    invalid.meta.week = 99;
    expect(validate(invalid)).toBe(false);
  });
});
