const TEST_ERROR = 'FE-51 intentional boundary test failure';

/** Only the explicitly armed FE-51 client render failure may bypass the console gate. */
export class ExpectedError {
  private remaining = 0;

  expectNext() {
    if (this.remaining)
      throw new Error('The previous expected error was not observed');
    this.remaining++;
  }

  consume(message: string, url: string): boolean {
    if (!this.remaining || new URL(url).pathname !== '/dev/error') return false;
    const firstLine = message.split('\n')[0];
    if (firstLine !== TEST_ERROR && firstLine !== `Error: ${TEST_ERROR}`)
      return false;
    this.remaining--;
    return true;
  }

  get pending() {
    return this.remaining;
  }
}
