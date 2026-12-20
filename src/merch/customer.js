const shippingFields = ["name", "phone", "address1", "address2", "city", "state", "pin"];
const labels = { name: "full name", phone: "phone number", address1: "street address", address2: "area or landmark", city: "city", state: "state or union territory", pin: "PIN code", email: "email address" };

function field(input, key) {
  const value = input?.[key] ?? (key === "address2" ? "" : undefined);
  if (typeof value !== "string" || value.length > 200 || [...value].some((char) => char.charCodeAt(0) < 32 || char.charCodeAt(0) === 127) || (key !== "address2" && !value.trim()))
    throw new Error("Check your " + labels[key] + ".");
  return value.trim();
}

export function validateShipping(input) {
  const shipping = Object.fromEntries(shippingFields.map((key) => [key, field(input, key)]));
  shipping.phone = shipping.phone.replace(/[ ()-]/g, "");
  if (!/^(?:\+91)?[6-9][0-9]{9}$/.test(shipping.phone))
    throw new Error("Enter a valid Indian mobile number.");
  if (!/^[1-9][0-9]{5}$/.test(shipping.pin))
    throw new Error("Enter a valid six-digit Indian PIN code.");
  return { ...shipping, country: "India" };
}

export function validateCustomer(input) {
  const email = field(input, "email");
  if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email))
    throw new Error("Enter a valid email address.");
  return { ...validateShipping(input), email };
}
