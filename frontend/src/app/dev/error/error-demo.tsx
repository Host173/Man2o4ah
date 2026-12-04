'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';

export function ErrorDemo() {
  const [fail, setFail] = useState(false);
  if (fail) throw new Error('FE-51 intentional boundary test failure');

  return (
    <main id="main">
      <h1>Error recovery test</h1>
      <p>The page is working. Trigger a render failure to test recovery.</p>
      <Button onClick={() => setFail(true)}>Trigger test error</Button>
    </main>
  );
}
