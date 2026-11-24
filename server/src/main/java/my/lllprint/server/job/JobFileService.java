package my.lllprint.server.job;

import java.sql.Timestamp;
import java.time.Clock;
import java.time.Instant;
import java.util.List;
import java.util.Locale;
import java.util.Map;
import java.util.Set;

import org.springframework.jdbc.core.simple.JdbcClient;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import my.lllprint.server.api.Refusal;
import my.lllprint.server.api.Refused;
import my.lllprint.server.identity.AskingAccount;

/**
 * Artwork (canvas-F Artwork.html): the mockup picture, shown on the job
 * sheet, and the print file for the printer. Up to 20 MB each, kept in the
 * database with the job.
 */
@Service
public class JobFileService {

	public static final long LARGEST = 20L * 1024 * 1024;

	/** What each kind takes, by file ending: JPG or PNG; PDF, AI or PNG. */
	private static final Map<String, Set<String>> ENDINGS = Map.of(
			"mockup", Set.of("jpg", "jpeg", "png"),
			"print", Set.of("pdf", "ai", "png"));

	private final JobRepository jobs;

	private final JdbcClient database;

	private final Clock clock;

	public JobFileService(JobRepository jobs, JdbcClient database, Clock clock) {
		this.jobs = jobs;
		this.database = database;
		this.clock = clock;
	}

	public record Listed(Long id, String kind, String fileName, String contentType, long sizeBytes, Instant addedAt) {
	}

	public record Content(String fileName, String contentType, byte[] bytes) {
	}

	@Transactional(readOnly = true)
	public List<Listed> list(AskingAccount account, Long jobId) {
		theJob(account, jobId);
		return database.sql("""
				SELECT id, kind, file_name, content_type, size_bytes, added_at FROM job_file
				WHERE shop_id = ? AND job_id = ? ORDER BY kind, id""")
				.param(account.shopId()).param(jobId)
				.query((row, at) -> new Listed(row.getLong(1), row.getString(2), row.getString(3), row.getString(4),
						row.getLong(5), row.getTimestamp(6).toInstant()))
				.list();
	}

	@Transactional
	public Listed add(AskingAccount account, Long jobId, String kind, String fileName, String contentType,
			byte[] bytes) {
		theJob(account, jobId);
		Set<String> allowed = ENDINGS.get(kind);
		if (allowed == null) {
			throw new Refused(Refusal.INVALID, "Choose Mockup or Print file.");
		}
		String name = fileName == null || fileName.isBlank() ? "file" : fileName.strip();
		String ending = name.contains(".") ? name.substring(name.lastIndexOf('.') + 1).toLowerCase(Locale.ROOT) : "";
		if (!allowed.contains(ending)) {
			throw new Refused(Refusal.INVALID, kind.equals("mockup")
					? "The mockup must be a JPG or PNG picture." : "The print file must be a PDF, AI or PNG file.");
		}
		if (bytes.length == 0 || bytes.length > LARGEST) {
			throw new Refused(Refusal.INVALID, "A file can be up to 20 MB.");
		}
		Instant now = clock.instant();
		String type = contentType == null || contentType.isBlank() ? "application/octet-stream" : contentType;
		database.sql("""
				INSERT INTO job_file (shop_id, job_id, kind, file_name, content_type, size_bytes, content, added_at, added_by)
				VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?)""")
				.param(account.shopId()).param(jobId).param(kind).param(name).param(type).param((long) bytes.length)
				.param(bytes).param(Timestamp.from(now)).param(account.accountId()).update();
		Long id = database.sql("SELECT LAST_INSERT_ID()").query(Long.class).single();
		return new Listed(id, kind, name, type, bytes.length, now);
	}

	@Transactional(readOnly = true)
	public Content read(AskingAccount account, Long jobId, Long fileId) {
		theJob(account, jobId);
		return database.sql("SELECT file_name, content_type, content FROM job_file WHERE shop_id = ? AND job_id = ? AND id = ?")
				.param(account.shopId()).param(jobId).param(fileId)
				.query((row, at) -> new Content(row.getString(1), row.getString(2), row.getBytes(3)))
				.optional()
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "That file is not on this job."));
	}

	@Transactional
	public void remove(AskingAccount account, Long jobId, Long fileId) {
		theJob(account, jobId);
		int gone = database.sql("DELETE FROM job_file WHERE shop_id = ? AND job_id = ? AND id = ?")
				.param(account.shopId()).param(jobId).param(fileId).update();
		if (gone == 0) {
			throw new Refused(Refusal.NOT_FOUND, "That file is not on this job.");
		}
	}

	private void theJob(AskingAccount account, Long jobId) {
		jobs.findById(jobId)
				.filter(job -> job.shopId().equals(account.shopId()))
				.orElseThrow(() -> new Refused(Refusal.NOT_FOUND, "That job is not in this shop."));
	}

}
