package my.lllprint.server.job;

import jakarta.persistence.Column;
import jakarta.persistence.Entity;
import jakarta.persistence.GeneratedValue;
import jakarta.persistence.GenerationType;
import jakarta.persistence.Id;
import jakarta.persistence.Table;

/**
 * One row of the job: a variant, a size, how many, and the name and number
 * for a jersey. Typed in Edit job (canvas-F EditJob.html), not on the quotation.
 */
@Entity
@Table(name = "job_row")
public class JobRow {

	@Id
	@GeneratedValue(strategy = GenerationType.IDENTITY)
	private Long id;

	@Column(name = "shop_id", nullable = false)
	private Long shopId;

	@Column(name = "job_id", nullable = false, updatable = false)
	private Long jobId;

	@Column(name = "position", nullable = false)
	private int position;

	@Column(name = "variant", nullable = false, length = 200)
	private String variant;

	@Column(name = "size", nullable = false, length = 40)
	private String size;

	@Column(name = "quantity", nullable = false)
	private int quantity;

	@Column(name = "name", length = 100)
	private String name;

	@Column(name = "number", length = 20)
	private String number;

	protected JobRow() {
		// for JPA
	}

	public JobRow(Long shopId, Long jobId, int position, String variant, String size, int quantity, String name,
			String number) {
		this.shopId = shopId;
		this.jobId = jobId;
		this.position = position;
		this.variant = variant;
		this.size = size;
		this.quantity = quantity;
		this.name = name;
		this.number = number;
	}

	public Long id() {
		return id;
	}

	public int position() {
		return position;
	}

	public String variant() {
		return variant;
	}

	public String size() {
		return size;
	}

	public int quantity() {
		return quantity;
	}

	public String name() {
		return name;
	}

	public String number() {
		return number;
	}

}
