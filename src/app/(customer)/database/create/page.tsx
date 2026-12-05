import React from 'react';
import CreateDatabaseClient from './CreateDatabaseClient';
import Link from 'next/link';
import { Database, ArrowLeft, ShieldAlert } from 'lucide-react';

export const metadata = { title: 'Create Database Instance — LioranDB' };

export default async function CreateInstancePage() {
  return <CreateDatabaseClient activeDatabasesCount={0} maxLimit={2} />;
}
