export default interface SeedConfiguration {
    projectStarted?: string; // YYYYMMDDHHmm 
    gitURL?: string;
    firstCommitTimestamp?: string; //  git log --reverse --format=%ct | head -n1
    combinedFields?: string; // <remote_url>|<first_commit_epoch>|<start_time>
    sha256FirstTwelve?: string; // sha256 of the first 12 characters of the combined fields
    seed?: string;
}