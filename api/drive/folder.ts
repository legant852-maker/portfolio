import type {ServerResponse} from 'http';
import {DRIVE_FOLDER_ID, fetchDriveFolderEntries} from '../_lib/drive';

export default async function handler(_req: unknown, res: ServerResponse) {
  const {folderName, entries} = await fetchDriveFolderEntries();
  res.statusCode = 200;
  res.setHeader('Content-Type', 'application/json');
  res.setHeader('Cache-Control', 'public, max-age=30, s-maxage=60');
  res.end(
    JSON.stringify({
      folderId: DRIVE_FOLDER_ID,
      folderUrl: `https://drive.google.com/drive/folders/${DRIVE_FOLDER_ID}`,
      folderName,
      count: entries.length,
    })
  );
}
