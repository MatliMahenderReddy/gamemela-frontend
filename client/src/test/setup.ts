import { configure } from '@testing-library/react';
import '@testing-library/jest-dom/vitest';
import '../i18n';

// The first render in a file is slow when the whole suite runs in parallel; don't flake on it.
configure({ asyncUtilTimeout: 5000 });
