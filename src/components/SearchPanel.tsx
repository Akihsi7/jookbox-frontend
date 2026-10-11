import {
  ActionIcon,
  Box,
  Button,
  Card,
  Group,
  Image,
  ScrollArea,
  Skeleton,
  Stack,
  Text,
  TextInput,
  ThemeIcon,
  Tooltip,
  rem,
} from '@mantine/core';
import { IconPlus, IconSearch, IconBrandYoutube } from '@tabler/icons-react';
import { formatDuration } from '../utils/format';

export interface SearchResult {
  videoId: string;
  title: string;
  thumbUrl?: string;
  durationSeconds: number;
}

interface SearchPanelProps {
  searchTerm: string;
  onSearchTermChange: (value: string) => void;
  onSearch: () => void;
  searching: boolean;
  results: SearchResult[];
  onAdd: (result: SearchResult) => void;
}

const SearchPanel = ({
  searchTerm,
  onSearchTermChange,
  onSearch,
  searching,
  results,
  onAdd,
}: SearchPanelProps) => {
  return (
    <Card withBorder padding="lg" radius="lg" shadow="md">
      <Group gap="xs" mb="md">
        <ThemeIcon variant="light" color="red" radius="md">
          <IconBrandYoutube size={18} />
        </ThemeIcon>
        <Text fw={700} size="md">
          Search YouTube
        </Text>
      </Group>

      <Group gap={0} wrap="nowrap" align="stretch">
        <TextInput
          placeholder="Search songs or artists"
          value={searchTerm}
          onChange={(event) => onSearchTermChange(event.currentTarget.value)}
          onKeyDown={(event) => {
            if (event.key === 'Enter') onSearch();
          }}
          style={{ flex: 1, minWidth: 0 }}
          styles={{
            input: {
              borderTopRightRadius: 0,
              borderBottomRightRadius: 0,
              borderRight: 'none',
            },
          }}
        />
        <Button
          onClick={onSearch}
          loading={searching}
          leftSection={<IconSearch size={16} />}
          style={{
            borderTopLeftRadius: 0,
            borderBottomLeftRadius: 0,
          }}
        >
          Search
        </Button>
      </Group>

      <ScrollArea.Autosize mah={rem(280)} mt="md" type="auto" offsetScrollbars>
        <Stack gap="xs">
          {searching ? (
            Array.from({ length: 3 }).map((_, i) => (
              <Group key={i} gap="sm" wrap="nowrap" p="xs">
                <Skeleton height={44} width={66} radius="sm" />
                <Box style={{ flex: 1 }}>
                  <Skeleton height={11} width="85%" radius="xl" />
                  <Skeleton height={9} width="40%" radius="xl" mt={8} />
                </Box>
              </Group>
            ))
          ) : results.length ? (
            results.map((result) => (
              <Group
                key={result.videoId}
                className="jb-row"
                gap="sm"
                wrap="nowrap"
                p="xs"
                style={{
                  borderRadius: 'var(--mantine-radius-md)',
                  backgroundColor: 'var(--mantine-color-default)',
                }}
              >
                {result.thumbUrl ? (
                  <Image
                    src={result.thumbUrl}
                    alt=""
                    w={rem(66)}
                    h={rem(44)}
                    radius="sm"
                    fit="cover"
                    style={{ flex: '0 0 auto' }}
                  />
                ) : (
                  <ThemeIcon
                    variant="light"
                    color="gray"
                    radius="sm"
                    style={{ width: rem(66), height: rem(44), flex: '0 0 auto' }}
                  >
                    <IconBrandYoutube size={18} />
                  </ThemeIcon>
                )}
                <Box style={{ flex: 1, minWidth: 0 }}>
                  <Text size="sm" fw={600} lineClamp={2} lh={1.25}>
                    {result.title}
                  </Text>
                  <Text size="xs" c="dimmed" ff="monospace" mt={2}>
                    {formatDuration(result.durationSeconds)}
                  </Text>
                </Box>
                <Tooltip label="Add to queue" withArrow>
                  <ActionIcon
                    variant="light"
                    color="brand"
                    size="lg"
                    radius="md"
                    aria-label="Add to queue"
                    onClick={() => onAdd(result)}
                  >
                    <IconPlus size={18} />
                  </ActionIcon>
                </Tooltip>
              </Group>
            ))
          ) : (
            <Text c="dimmed" size="sm" ta="center" py="lg">
              Search for a track to add it to the queue.
            </Text>
          )}
        </Stack>
      </ScrollArea.Autosize>
    </Card>
  );
};

export default SearchPanel;
