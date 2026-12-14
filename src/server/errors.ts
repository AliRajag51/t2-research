import "server-only";

/**
 * An error whose message is written for the customer. Anything that is not one
 * of these is a fault the customer cannot act on and becomes a generic 500.
 */
export class CustomerFacingError extends Error {
  constructor(
    message: string,
    readonly status = 400,
  ) {
    super(message);
    this.name = "CustomerFacingError";
  }
}
