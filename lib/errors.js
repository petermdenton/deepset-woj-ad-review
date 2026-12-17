export class ReviewError extends Error {
  constructor(status, message) {
    super(message);
    this.name = "ReviewError";
    this.status = status;
  }
}
