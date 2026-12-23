import {preferences} from "./preferences.ts";
export const intakeFields = [
  { name: "product_name", label: "Product name", maxLength: 160 },
  { name: "product_category", label: "Product category", maxLength: 160 },
  { name: "product_description", label: "Product description", maxLength: 3000, multiline: true },
  { name: "materials", label: "Material requirements", maxLength: 1000, multiline: true },
  { name: "manufacturing_process", label: "Manufacturing process, if known", maxLength: 300 },
  { name: "annual_volume", label: "Annual volume and units", maxLength: 160 },
  { name: "order_quantities", label: "Order quantities and units", maxLength: 160 },
  { name: "current_country", label: "Current sourcing country, if applicable", maxLength: 160 },
  { name: "preferred_countries", label: "Preferred countries", maxLength: 300 },
  { name: "excluded_countries", label: "Excluded countries", maxLength: 300 },
  { name: "certifications", label: "Required certifications", maxLength: 1000, multiline: true },
  { name: "quality_requirements", label: "Quality requirements", maxLength: 1000, multiline: true },
  { name: "delivery_location", label: "Target delivery location", maxLength: 300 },
  { name: "target_pricing", label: "Target pricing and currency, optional and confidential", maxLength: 300 },
  { name: "objectives", label: "Sourcing objectives", maxLength: 1500, multiline: true },
  { name: "additional_requirements", label: "Additional requirements", maxLength: 1500, multiline: true },
  { name:"supplier_search",label:"Supplier search preference",maxLength:30 },
  { name:"supplier_list",label:"Supplier names, websites and aliases",maxLength:4000,multiline:true },
] as const;

export function readIntake(form: FormData) {
  const details: Record<string, string> = {};
  for (const field of intakeFields) {
    const value = form.get(field.name);
    if ((field.name==="supplier_search"||field.name==="supplier_list")&&!value)continue;
    if (typeof value !== "string" || value.length > field.maxLength) return null;
    details[field.name] = value.trim();
  }
  return preferences(details)?details:null;
}

export function isUuid(value: string) {
  return /^[a-f0-9]{8}(?:-[a-f0-9]{4}){3}-[a-f0-9]{12}$/i.test(value);
}

const requiredSubmissionFields = new Set(["product_name", "product_description", "annual_volume", "delivery_location"]);

export function missingSubmissionFields(details: Record<string, string>) {
  return intakeFields.filter(({ name }) => requiredSubmissionFields.has(name) && !details[name]?.trim());
}
