const { S3Client, PutObjectCommand } = require("@aws-sdk/client-s3");
const fs = require("fs");
const path = require("path");
const mime = require("mime-types");

const s3 = new S3Client({
  region: process.env.AWS_REGION || "us-east-1",
  credentials: {
    accessKeyId: process.env.AWS_ACCESS_KEY_ID,
    secretAccessKey: process.env.AWS_SECRET_ACCESS_KEY,
  },
});

const getAllFiles = (dirPath, arrayOfFiles = []) => {
  const files = fs.readdirSync(dirPath);

  files.forEach((file) => {
    const fullPath = path.join(dirPath, file);
    if (fs.statSync(fullPath).isDirectory()) {
      getAllFiles(fullPath, arrayOfFiles);
    } else {
      arrayOfFiles.push(fullPath);
    }
  });

  return arrayOfFiles;
};

const uploadToS3 = async (localDir, deploymentId) => {
  const bucket = process.env.S3_BUCKET_NAME;
  const allFiles = getAllFiles(localDir);
  const uploadedUrls = [];

  for (const filePath of allFiles) {
    const relativePath = path.relative(localDir, filePath);
    const s3Key = `deployments/${deploymentId}/${relativePath}`;

    const contentType = mime.lookup(filePath) || "application/octet-stream";

    const fileContent = fs.readFileSync(filePath);

    const command = new PutObjectCommand({
      Bucket: bucket,
      Key: s3Key,
      Body: fileContent,
      ContentType: contentType,
    });

    await s3.send(command);
    uploadedUrls.push(s3Key);
  }

  const websiteUrl = `http://${bucket}.s3-website-${process.env.AWS_REGION || "us-east-1"}.amazonaws.com/deployments/${deploymentId}/index.html`;

  return { websiteUrl, fileCount: allFiles.length };
};

module.exports = uploadToS3;
