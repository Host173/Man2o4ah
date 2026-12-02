import type { Metadata } from 'next';
import type { ReactNode } from 'react';
import { notFound } from 'next/navigation';
import {
  ArrowRight,
  Bell,
  Calendar,
  Compass,
  Heart,
  Mail,
  Menu,
  Plane,
  Search,
  Star,
  Users,
} from 'lucide-react';
import { Avatar } from '@/components/ui/avatar';
import { Button, type ButtonVariant } from '@/components/ui/button';
import { CheckboxRow } from '@/components/ui/checkbox-row';
import { DataTable } from '@/components/ui/data-table';
import { EmptyState } from '@/components/ui/empty-state';
import { Icon } from '@/components/ui/icon';
import { IconButton } from '@/components/ui/icon-button';
import { Logo } from '@/components/ui/logo';
import { Pagination } from '@/components/ui/pagination';
import { PhotoCard } from '@/components/ui/photo-card';
import { RatingStars } from '@/components/ui/rating-stars';
import { SelectField } from '@/components/ui/select-field';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/ui/status-badge';
import { Stepper } from '@/components/ui/stepper';
import { TextArea } from '@/components/ui/text-area';
import { TextField } from '@/components/ui/text-field';
import { TextLink } from '@/components/ui/text-link';
import { isComponentPreviewEnabled } from './preview-enabled';
import {
  CountdownDemos,
  DateRangeDemos,
  DialogDemos,
  ErrorBannerDemo,
  SortableTableDemo,
  TabsDemo,
  ToastDemos,
} from './preview-client';
import { sampleColumns, sampleRows } from './sample-data';
import styles from './page.module.css';

export const metadata: Metadata = {
  title: 'Component preview',
  robots: { index: false, follow: false },
};

const SECTIONS = [
  ['c-typography', 'Typography'],
  ['c-icon', 'Icon'],
  ['c-logo', 'Logo'],
  ['c-button', 'Button'],
  ['c-icon-button', 'IconButton'],
  ['c-text-link', 'TextLink'],
  ['c-text-field', 'TextField'],
  ['c-text-area', 'TextArea'],
  ['c-select-field', 'SelectField'],
  ['c-checkbox-row', 'CheckboxRow'],
  ['c-date-range-picker', 'DateRangePicker'],
  ['c-stepper', 'Stepper'],
  ['c-countdown', 'Countdown / HoldTimer'],
  ['c-dialog', 'Dialog and ConfirmDialog'],
  ['c-toast', 'Toast'],
  ['c-skeleton', 'Skeleton'],
  ['c-empty-state', 'EmptyState'],
  ['c-error-banner', 'ErrorBanner'],
  ['c-status-badge', 'StatusBadge'],
  ['c-avatar', 'Avatar'],
  ['c-rating-stars', 'RatingStars'],
  ['c-photo-card', 'PhotoCard'],
  ['c-tabs', 'Tabs'],
  ['c-pagination', 'Pagination'],
  ['c-data-table', 'DataTable'],
  ['c-on-dark', 'On dark'],
] as const;

const TYPE_CLASSES = [
  ['type-display', 'Display headline'],
  ['type-page-title', 'Page title'],
  ['type-place', 'Place name'],
  ['type-section-title', 'Section title'],
  ['type-box-title', 'Box title'],
  ['type-body', 'Body text for paragraphs, plain and specific.'],
  ['type-body-sm', 'Small body for descriptions and helper text.'],
  ['type-label', 'Label for buttons and tabs'],
  ['type-card-name', 'Card name on a photo'],
  ['type-caption', 'Caption for counts and dates'],
  ['type-price-lg', '1,234.50'],
  ['type-price', '987.00'],
] as const;

const SAMPLE_NUMBERS = [
  '1,111.11',
  '8,888.88',
  '4,070.25',
  '19.99',
  '120',
  '4.8',
];

const LIGHT_VARIANTS: ButtonVariant[] = ['primary', 'secondary', 'danger'];
const FLIGHT_STEPS = [
  { id: 'passengers', label: 'Passengers' },
  { id: 'bags', label: 'Extra bags' },
  { id: 'review', label: 'Review' },
];

function Section({
  id,
  title,
  children,
}: {
  id: string;
  title: string;
  children: ReactNode;
}) {
  return (
    <section id={id} aria-labelledby={`${id}-title`} className={styles.section}>
      <h2 id={`${id}-title`} className="type-section-title">
        {title}
      </h2>
      {children}
    </section>
  );
}

function Group({ title, children }: { title: string; children: ReactNode }) {
  return (
    <div className={styles.group}>
      <h3 className={`${styles.groupTitle} type-label`}>{title}</h3>
      <div className={styles.row}>{children}</div>
    </div>
  );
}

const hrefForPage = () => '#c-pagination';

export default function ComponentPreviewPage() {
  if (!isComponentPreviewEnabled()) notFound();

  return (
    <main id="main" className={styles.page}>
      <h1 className="type-page-title">Component preview</h1>
      <p className={`${styles.intro} type-body`}>
        Every shared primitive from <code>src/components/ui</code> in each of
        its states. Hover and pressed states show on interaction. All data is
        placeholder data.
      </p>

      <nav aria-label="Components" className={styles.toc}>
        <ul>
          {SECTIONS.map(([id, label]) => (
            <li key={id}>
              <a href={`#${id}`}>{label}</a>
            </li>
          ))}
        </ul>
      </nav>

      <Section id="c-typography" title="Typography">
        <div className={styles.typeList}>
          {TYPE_CLASSES.map(([className, sample]) => (
            <div key={className} className={styles.typeRow}>
              <code className="type-caption">.{className}</code>
              <p
                className={`${className} ${className.includes('price') ? 'num' : ''}`}
              >
                {sample}
              </p>
            </div>
          ))}
        </div>
        <Group title="Tabular figures (.num)">
          <div className={`${styles.numbers} num type-body`}>
            {SAMPLE_NUMBERS.map((number) => (
              <span key={number}>{number}</span>
            ))}
          </div>
          <div className={`${styles.numbers} type-body`}>
            {SAMPLE_NUMBERS.map((number) => (
              <span key={number}>{number}</span>
            ))}
          </div>
        </Group>
      </Section>

      <Section id="c-icon" title="Icon">
        <Group title="16, 20, 24 and 32px">
          <Icon icon={Plane} size={16} />
          <Icon icon={Plane} />
          <Icon icon={Plane} size={24} />
          <Icon icon={Plane} size={32} />
          <Icon icon={Calendar} label="Dates" />
          <Icon icon={Users} label="Travellers" />
          <Icon icon={Star} label="Rating" />
        </Group>
      </Section>

      <Section id="c-logo" title="Logo">
        <Group title="Light, and as a home link">
          <Logo />
          <Logo href="/" />
        </Group>
      </Section>

      <Section id="c-button" title="Button">
        {LIGHT_VARIANTS.map((variant) => (
          <Group key={variant} title={`Variant: ${variant}`}>
            <Button variant={variant}>Default</Button>
            <Button variant={variant} disabled>
              Disabled
            </Button>
            <Button variant={variant} loading>
              Loading
            </Button>
            <Button variant={variant} size="lg">
              Large
            </Button>
            <Button variant={variant} size="lg" disabled>
              Large disabled
            </Button>
            <Button variant={variant} size="lg" loading>
              Large loading
            </Button>
          </Group>
        ))}
        <div className={`${styles.darkStrip} on-dark`}>
          <Group title="Variant: outline (on navy)">
            <Button variant="outline">Default</Button>
            <Button variant="outline" disabled>
              Disabled
            </Button>
            <Button variant="outline" loading>
              Loading
            </Button>
            <Button variant="outline" size="lg">
              Large
            </Button>
            <Button variant="outline" size="lg" disabled>
              Large disabled
            </Button>
            <Button variant="outline" size="lg" loading>
              Large loading
            </Button>
          </Group>
        </div>
        <Group title="Icons, links and full width">
          <Button variant="primary" iconEnd={ArrowRight}>
            Book This Trip
          </Button>
          <Button iconStart={Heart}>Save</Button>
          <Button href="#c-button" iconEnd={ArrowRight}>
            View Details
          </Button>
          <Button href="#c-button" disabled>
            Disabled link
          </Button>
          <Button size="compact">Compact</Button>
        </Group>
        <div className={styles.narrow}>
          <Button variant="primary" size="lg" fullWidth iconEnd={ArrowRight}>
            Proceed to Payment
          </Button>
        </div>
      </Section>

      <Section id="c-icon-button" title="IconButton">
        <Group title="Light">
          <IconButton icon={Search} label="Search" />
          <IconButton icon={Bell} label="Notifications, 3 unread" badge={3} />
          <IconButton icon={Menu} label="Open menu" disabled />
        </Group>
      </Section>

      <Section id="c-text-link" title="TextLink">
        <Group title="Plain and with arrow">
          <TextLink href="#c-text-link">Forgot password?</TextLink>
          <TextLink href="#c-text-link" arrow>
            View all
          </TextLink>
        </Group>
      </Section>

      <Section id="c-text-field" title="TextField">
        <div className={styles.fields}>
          <TextField label="Empty" placeholder="Placeholder text" />
          <TextField label="Filled" defaultValue="Sample value" />
          <TextField
            label="With hint"
            hint="At least 8 characters."
            type="password"
          />
          <TextField
            label="With error"
            type="email"
            defaultValue="not-an-email"
            error="Enter a valid email address."
          />
          <TextField label="Disabled" defaultValue="Read only value" disabled />
          <TextField
            label="With icon"
            iconStart={Mail}
            placeholder="name@example.com"
            required
          />
        </div>
      </Section>

      <Section id="c-text-area" title="TextArea">
        <div className={styles.fields}>
          <TextArea label="Empty" placeholder="Write a comment" />
          <TextArea label="Filled" defaultValue="Sample comment text." />
          <TextArea label="With hint" hint="Up to 500 characters." />
          <TextArea label="With error" error="Write at least 10 characters." />
          <TextArea label="Disabled" defaultValue="Read only" disabled />
        </div>
      </Section>

      <Section id="c-select-field" title="SelectField">
        <div className={styles.fields}>
          <SelectField
            label="Duration"
            options={[
              { value: 'any', label: 'Any duration' },
              { value: 'short', label: 'Up to 3 days' },
              { value: 'week', label: 'About a week' },
            ]}
          />
          <SelectField
            label="With hint"
            hint="Applied at once."
            options={[{ value: 'any', label: 'Any duration' }]}
          />
          <SelectField
            label="With error"
            error="Choose a cabin."
            options={[{ value: '', label: 'Choose…' }]}
          />
          <SelectField
            label="Disabled"
            disabled
            options={[{ value: 'x', label: 'Unavailable' }]}
          />
        </div>
        <Group title="Inline label (sort)">
          <SelectField
            inlineLabel="Sort by:"
            options={[
              { value: 'popular', label: 'Most Popular' },
              { value: 'price', label: 'Lowest price' },
              { value: 'rating', label: 'Highest rating' },
            ]}
          />
        </Group>
      </Section>

      <Section id="c-checkbox-row" title="CheckboxRow">
        <div className={styles.checks}>
          <CheckboxRow label="Unchecked" />
          <CheckboxRow label="Checked" defaultChecked />
          <CheckboxRow label="Disabled" disabled />
          <CheckboxRow label="Disabled and checked" disabled defaultChecked />
          <CheckboxRow
            label="With description"
            description="Placeholder description text."
          />
          <CheckboxRow label="With error" error="Accept to continue." />
        </div>
      </Section>

      <Section id="c-date-range-picker" title="DateRangePicker">
        <DateRangeDemos />
      </Section>

      <Section id="c-stepper" title="Stepper">
        <div className={styles.stack}>
          <Stepper
            aria-label="Flight booking, first step"
            steps={FLIGHT_STEPS}
            currentStepId="passengers"
          />
          <Stepper
            aria-label="Flight booking, middle step"
            steps={FLIGHT_STEPS}
            currentStepId="bags"
          />
          <Stepper
            aria-label="Flight booking, review step"
            steps={FLIGHT_STEPS}
            currentStepId="review"
          />
          <Stepper
            aria-label="Hotel booking"
            steps={[
              { id: 'guests', label: 'Guests' },
              { id: 'review', label: 'Review' },
            ]}
            currentStepId="review"
          />
        </div>
      </Section>

      <Section id="c-countdown" title="Countdown / HoldTimer">
        <CountdownDemos />
      </Section>

      <Section id="c-dialog" title="Dialog and ConfirmDialog">
        <DialogDemos />
      </Section>

      <Section id="c-toast" title="Toast">
        <ToastDemos />
      </Section>

      <Section id="c-skeleton" title="Skeleton">
        <div
          className={styles.skeletons}
          role="group"
          aria-busy="true"
          aria-label="Skeleton examples"
        >
          <Skeleton variant="card" />
          <div className={styles.stack}>
            <Skeleton variant="circle" />
            <Skeleton variant="text" lines={3} />
            <Skeleton variant="block" />
          </div>
        </div>
      </Section>

      <Section id="c-empty-state" title="EmptyState">
        <div className={styles.twoUp}>
          <EmptyState
            icon={Compass}
            headingLevel={3}
            title="No trips yet"
            description="Search for a destination to start planning your next trip."
            action={
              <Button variant="primary" href="#c-empty-state">
                Explore Destinations
              </Button>
            }
          />
          <EmptyState
            icon={Search}
            headingLevel={3}
            tone="page"
            title="No results"
            description="Try fewer filters."
          />
        </div>
      </Section>

      <Section id="c-error-banner" title="ErrorBanner">
        <div className={styles.stack}>
          <ErrorBannerDemo />
        </div>
      </Section>

      <Section id="c-status-badge" title="StatusBadge">
        <Group title="Every tone">
          <StatusBadge tone="success" label="Confirmed" />
          <StatusBadge tone="warning" label="Pending" />
          <StatusBadge tone="danger" label="Payment failed" />
          <StatusBadge tone="info" label="Sample info" />
          <StatusBadge tone="neutral" label="Cancelled" />
        </Group>
      </Section>

      <Section id="c-avatar" title="Avatar">
        <Group title="Photo and initials at 24, 32, 40">
          <Avatar name="Sample Member" src="/dev/sample-avatar.svg" size={24} />
          <Avatar name="Sample Member" src="/dev/sample-avatar.svg" size={32} />
          <Avatar name="Sample Member" src="/dev/sample-avatar.svg" />
          <Avatar name="Sample Member" size={24} />
          <Avatar name="Sample Member" size={32} />
          <Avatar name="Sample Member" />
        </Group>
      </Section>

      <Section id="c-rating-stars" title="RatingStars">
        <Group title="With value and with no ratings">
          <RatingStars rating={4.8} reviewCount={120} />
          <RatingStars rating={3} reviewCount={1} />
          <RatingStars rating={null} />
        </Group>
      </Section>

      <Section id="c-photo-card" title="PhotoCard">
        <div className={styles.cards}>
          <PhotoCard
            href="#c-photo-card"
            imageSrc="/dev/sample-photo.svg"
            imageAlt="Sample destination"
            title="Sample destination"
            rating={4.8}
            reviewCount={120}
            showArrow
          />
          <PhotoCard
            href="#c-photo-card"
            imageSrc="/dev/sample-photo.svg"
            imageAlt="Sample destination with a very long name"
            title="Sample destination with a very long name that needs two lines at most"
            rating={4.6}
            reviewCount={87}
            price="From 000.00"
          />
          <PhotoCard
            href="#c-photo-card"
            imageAlt="Sample destination without a photo"
            title="No photo"
            rating={4.2}
            reviewCount={15}
            caption="Sample region"
          />
          <PhotoCard
            href="#c-photo-card"
            imageSrc="/dev/sample-photo.svg"
            imageAlt="Sample new destination"
            title="No rating yet"
            rating={null}
            price="From 000.00"
            showArrow
          />
        </div>
      </Section>

      <Section id="c-tabs" title="Tabs">
        <TabsDemo />
      </Section>

      <Section id="c-pagination" title="Pagination">
        <div className={styles.stack}>
          <Pagination
            page={1}
            totalPages={5}
            hrefFor={hrefForPage}
            aria-label="First page"
          />
          <Pagination
            page={3}
            totalPages={5}
            hrefFor={hrefForPage}
            aria-label="Middle page"
          />
          <Pagination
            page={5}
            totalPages={5}
            hrefFor={hrefForPage}
            aria-label="Last page"
          />
        </div>
      </Section>

      <Section id="c-data-table" title="DataTable">
        <div className={styles.stack}>
          <DataTable
            caption="Populated table"
            showCaption
            columns={sampleColumns}
            rows={sampleRows}
            rowKey={(row) => row.id}
            footer={
              <Pagination
                page={2}
                totalPages={4}
                hrefFor={hrefForPage}
                aria-label="Table pagination"
              />
            }
          />
          <SortableTableDemo />
          <DataTable
            caption="Loading table"
            showCaption
            columns={sampleColumns}
            rows={[]}
            rowKey={(row) => row.id}
            loading
          />
          <DataTable
            caption="Empty table"
            showCaption
            columns={sampleColumns}
            rows={[]}
            rowKey={(row) => row.id}
            empty={
              <EmptyState
                icon={Search}
                headingLevel={3}
                title="No accounts match"
                description="Try another search."
              />
            }
          />
        </div>
      </Section>

      <section
        id="c-on-dark"
        aria-labelledby="c-on-dark-title"
        className={`${styles.section} ${styles.dark} on-dark`}
      >
        <h2 id="c-on-dark-title" className="type-section-title">
          On dark
        </h2>
        <Group title="Logo, outline button, icon buttons, rating">
          <Logo tone="dark" href="/" />
          <Button variant="outline" iconStart={Plane}>
            Add Activity
          </Button>
          <IconButton
            icon={Bell}
            label="Notifications, 2 unread"
            tone="dark"
            badge={2}
          />
          <IconButton icon={Search} label="Search" tone="dark" />
          <Avatar name="Sample Member" src="/dev/sample-avatar.svg" ring />
          <RatingStars rating={4.9} reviewCount={240} tone="dark" />
        </Group>
        <div className={styles.cards}>
          <PhotoCard
            href="#c-on-dark"
            imageSrc="/dev/sample-photo.svg"
            imageAlt="Sample destination on navy"
            title="Sample destination"
            rating={4.7}
            reviewCount={64}
            price="From 000.00"
            showArrow
          />
        </div>
      </section>
    </main>
  );
}
